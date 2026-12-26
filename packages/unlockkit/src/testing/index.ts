export type FakeBehavior = "approve" | "cancel" | "fail" | "unsupported";

export interface FakeAuthenticator {
  /** How the next prompt ends. Change it at any time. */
  behavior: FakeBehavior;
  /** Puts the real browser functions back. */
  restore(): void;
}

const USER_PRESENT = 0x01;
const USER_VERIFIED = 0x04;

function toBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

function toBytes(source: BufferSource): Uint8Array<ArrayBuffer> {
  return source instanceof ArrayBuffer
    ? new Uint8Array(source.slice(0))
    : new Uint8Array(
        source.buffer.slice(
          source.byteOffset,
          source.byteOffset + source.byteLength,
        ) as ArrayBuffer,
      );
}

/**
 * Replaces the browser's WebAuthn functions with a simulated device, for tests only.
 * It does not prove that a real Face ID, Touch ID or Windows Hello prompt works.
 */
export function createFakeAuthenticator(behavior: FakeBehavior = "approve"): FakeAuthenticator {
  const fake: FakeAuthenticator = { behavior, restore };

  async function respond(
    type: "webauthn.create" | "webauthn.get",
    challenge: BufferSource,
    rpId: string,
    id: Uint8Array<ArrayBuffer>,
  ): Promise<unknown> {
    if (fake.behavior === "cancel" || fake.behavior === "unsupported") {
      throw new DOMException("The operation was not allowed.", "NotAllowedError");
    }
    const clientData = {
      type,
      challenge: toBase64Url(toBytes(challenge)),
      origin: location.origin,
    };
    const rpIdHash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(rpId));
    const authenticatorData = new Uint8Array(37);
    authenticatorData.set(new Uint8Array(rpIdHash));
    authenticatorData[32] = fake.behavior === "fail" ? USER_PRESENT : USER_PRESENT | USER_VERIFIED;
    return {
      id: toBase64Url(id),
      rawId: id.buffer,
      type: "public-key",
      response: {
        clientDataJSON: new TextEncoder().encode(JSON.stringify(clientData)).buffer,
        authenticatorData: authenticatorData.buffer,
        getAuthenticatorData: () => authenticatorData.buffer,
      },
    };
  }

  const credentials = {
    create: async ({ publicKey }: { publicKey: PublicKeyCredentialCreationOptions }) =>
      respond(
        "webauthn.create",
        publicKey.challenge,
        publicKey.rp.id ?? location.hostname,
        crypto.getRandomValues(new Uint8Array(16)),
      ),
    get: async ({ publicKey }: { publicKey: PublicKeyCredentialRequestOptions }) => {
      const [allowed] = publicKey.allowCredentials ?? [];
      if (!allowed) throw new DOMException("No credential.", "NotAllowedError");
      return respond(
        "webauthn.get",
        publicKey.challenge,
        publicKey.rpId ?? location.hostname,
        toBytes(allowed.id),
      );
    },
  };
  const publicKeyCredential = {
    isUserVerifyingPlatformAuthenticatorAvailable: async () => fake.behavior !== "unsupported",
  };

  const replaced = [
    [navigator, "credentials", credentials],
    [globalThis, "PublicKeyCredential", publicKeyCredential],
  ] as const;
  const originals = replaced.map(([owner, key]) => Object.getOwnPropertyDescriptor(owner, key));
  for (const [owner, key, value] of replaced) {
    Object.defineProperty(owner, key, { value, configurable: true, writable: true });
  }

  function restore(): void {
    replaced.forEach(([owner, key], index) => {
      const original = originals[index];
      if (original) Object.defineProperty(owner, key, original);
      else Reflect.deleteProperty(owner, key);
    });
  }

  return fake;
}
