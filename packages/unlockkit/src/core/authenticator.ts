import { UnlockError } from "./errors.ts";

interface PromptOptions {
  readonly rpId: string;
  readonly signal?: AbortSignal;
}

export interface Authenticator {
  /** The reason unlocking cannot work here, or `null` when it can. */
  checkSupport(): Promise<UnlockError | null>;
  /** Opens the setup prompt and returns the new credential's ID. Call it directly from a click. */
  create(options: PromptOptions & { readonly appName: string }): Promise<string>;
  /** Opens the unlock prompt. Resolves only after every check passes. Call it directly from a click. */
  verify(options: PromptOptions & { readonly credentialId: string }): Promise<void>;
  /** Tells the browser that a credential is no longer used, where it supports that. */
  forget(credential: { readonly rpId: string; readonly credentialId: string }): void;
}

type CeremonyType = "webauthn.create" | "webauthn.get";

const PROMPT_TIMEOUT_MS = 60_000;
const ES256 = -7;
const RS256 = -257;
const RP_ID_HASH_LENGTH = 32;
const USER_PRESENT_AND_VERIFIED = 0x01 | 0x04;

function toBase64Url(buffer: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function toUnlockError(cause: unknown, aborted: boolean): UnlockError {
  if (cause instanceof UnlockError) return cause;
  const name = cause instanceof Error ? cause.name : "";
  if (aborted || name === "AbortError") {
    return new UnlockError("aborted", "The prompt was stopped.", { cause });
  }
  if (name === "NotAllowedError") {
    return new UnlockError("cancelled", "The prompt was cancelled or timed out.", { cause });
  }
  if (name === "SecurityError") {
    return new UnlockError("invalid-domain", "This domain cannot use the given `rpId`.", { cause });
  }
  return new UnlockError("unknown", "The prompt failed.", { cause });
}

export function createAuthenticator(window: Window & typeof globalThis): Authenticator {
  let current: AbortController | undefined;

  const randomBytes = () => window.crypto.getRandomValues(new Uint8Array(32));

  function findBlocker(): UnlockError | null {
    if (window.isSecureContext === false) {
      return new UnlockError("insecure-context", "Unlocking needs HTTPS or localhost.");
    }
    if (!window.PublicKeyCredential || !window.navigator.credentials) {
      return new UnlockError("unsupported", "This browser does not support WebAuthn.");
    }
    return null;
  }

  async function checkResponse(
    type: CeremonyType,
    challenge: ArrayBuffer,
    rpId: string,
    clientDataJSON: ArrayBuffer,
    authenticatorData: ArrayBuffer,
  ): Promise<void> {
    const data = new Uint8Array(authenticatorData);
    const flags = data[RP_ID_HASH_LENGTH] ?? 0;
    const hash = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(rpId));
    const clientData = JSON.parse(new TextDecoder().decode(clientDataJSON));
    const valid =
      clientData.type === type &&
      clientData.challenge === toBase64Url(challenge) &&
      clientData.origin === window.location.origin &&
      toBase64Url(authenticatorData.slice(0, RP_ID_HASH_LENGTH)) === toBase64Url(hash) &&
      (flags & USER_PRESENT_AND_VERIFIED) === USER_PRESENT_AND_VERIFIED;
    if (!valid) throw new Error("The response does not match the request.");
  }

  /** Runs one prompt at a time. `open` runs synchronously, to keep the browser's user gesture. */
  async function prompt<Raw, Result>(
    signal: AbortSignal | undefined,
    open: (signal: AbortSignal) => Promise<Raw>,
    check: (raw: Raw) => Promise<Result>,
  ): Promise<Result> {
    const blocker = findBlocker();
    if (blocker) throw blocker;
    if (signal?.aborted) throw new UnlockError("aborted", "The prompt was stopped.");

    current?.abort();
    const controller = new AbortController();
    current = controller;
    const abort = () => controller.abort();
    signal?.addEventListener("abort", abort, { once: true });
    try {
      // Some browsers and password managers never settle an aborted prompt.
      const stopped = new Promise<never>((_, reject) => {
        controller.signal.addEventListener("abort", () => reject(controller.signal.reason));
      });
      const raw = await Promise.race([open(controller.signal), stopped]);
      const result = await check(raw).catch((cause: unknown) => {
        throw new UnlockError("verification-failed", "The device's response was not valid.", {
          cause,
        });
      });
      controller.signal.throwIfAborted();
      return result;
    } catch (cause) {
      throw toUnlockError(cause, controller.signal.aborted);
    } finally {
      signal?.removeEventListener("abort", abort);
      if (current === controller) current = undefined;
    }
  }

  return {
    async checkSupport() {
      const blocker = findBlocker();
      if (blocker) return blocker;
      try {
        const { PublicKeyCredential } = window;
        if (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()) return null;
        return new UnlockError("unsupported", "This device has no built-in way to unlock.");
      } catch (cause) {
        return new UnlockError("unsupported", "The browser could not check for support.", {
          cause,
        });
      }
    },

    create({ rpId, appName, signal }) {
      const challenge = randomBytes();
      const label = `${appName} lock`;
      return prompt(
        signal,
        (promptSignal) =>
          window.navigator.credentials.create({
            signal: promptSignal,
            publicKey: {
              challenge,
              rp: { id: rpId, name: appName },
              // Random, because reusing a login passkey's user ID could replace that passkey.
              user: { id: randomBytes(), name: label, displayName: label },
              pubKeyCredParams: [
                { type: "public-key", alg: ES256 },
                { type: "public-key", alg: RS256 },
              ],
              authenticatorSelection: {
                authenticatorAttachment: "platform",
                residentKey: "discouraged",
                userVerification: "required",
              },
              attestation: "none",
              timeout: PROMPT_TIMEOUT_MS,
            },
          }),
        async (raw) => {
          const { rawId, response } = raw as PublicKeyCredential & {
            response: AuthenticatorAttestationResponse;
          };
          await checkResponse(
            "webauthn.create",
            challenge.buffer,
            rpId,
            response.clientDataJSON,
            response.getAuthenticatorData(),
          );
          return toBase64Url(rawId);
        },
      );
    },

    verify({ rpId, credentialId, signal }) {
      const challenge = randomBytes();
      return prompt(
        signal,
        (promptSignal) =>
          window.navigator.credentials.get({
            signal: promptSignal,
            publicKey: {
              challenge,
              rpId,
              allowCredentials: [
                {
                  type: "public-key",
                  id: fromBase64Url(credentialId),
                  transports: ["internal"],
                },
              ],
              userVerification: "required",
              timeout: PROMPT_TIMEOUT_MS,
            },
          }),
        async (raw) => {
          const { rawId, response } = raw as PublicKeyCredential & {
            response: AuthenticatorAssertionResponse;
          };
          if (toBase64Url(rawId) !== credentialId) throw new Error("Another credential answered.");
          await checkResponse(
            "webauthn.get",
            challenge.buffer,
            rpId,
            response.clientDataJSON,
            response.authenticatorData,
          );
        },
      );
    },

    forget(credential) {
      // Best effort: the credential is already removed from storage, so failure changes nothing.
      window.PublicKeyCredential?.signalUnknownCredential?.(credential).catch(() => undefined);
    },
  };
}
