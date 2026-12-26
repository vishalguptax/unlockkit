import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createFakeAuthenticator, type FakeAuthenticator } from "../testing/index.ts";
import { type Authenticator, createAuthenticator } from "./authenticator.ts";

const rpId = "example.com";
const FLAGS = 32;
let fake: FakeAuthenticator;
let authenticator: Authenticator;

beforeEach(() => {
  vi.stubGlobal("location", { origin: "https://example.com", hostname: rpId });
  vi.stubGlobal("isSecureContext", true);
  fake = createFakeAuthenticator();
  authenticator = createAuthenticator(globalThis as Window & typeof globalThis);
});

afterEach(() => {
  fake.restore();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

interface RawResponse {
  rawId: ArrayBuffer;
  response: {
    clientDataJSON: ArrayBuffer;
    authenticatorData: ArrayBuffer;
    getAuthenticatorData: () => ArrayBuffer;
  };
}

/** Lets a genuine response through, changed by `change`. */
function tamper(method: "create" | "get", change: (raw: RawResponse) => void) {
  const original = navigator.credentials[method].bind(navigator.credentials) as (
    options: unknown,
  ) => Promise<unknown>;
  vi.spyOn(navigator.credentials, method).mockImplementation(async (options: unknown) => {
    const raw = (await original(options)) as RawResponse;
    change(raw);
    return raw as unknown as Credential;
  });
}

const changeClientData = (fields: object) => (raw: RawResponse) => {
  const data = JSON.parse(new TextDecoder().decode(raw.response.clientDataJSON));
  raw.response.clientDataJSON = new TextEncoder().encode(
    JSON.stringify({ ...data, ...fields }),
  ).buffer;
};
const changeByte = (index: number, value: number) => (raw: RawResponse) => {
  new Uint8Array(raw.response.authenticatorData)[index] = value;
};

const setup = (signal?: AbortSignal) =>
  authenticator.create({ rpId, appName: "Acme", ...(signal && { signal }) });
const unlock = (credentialId: string, signal?: AbortSignal) =>
  authenticator.verify({ rpId, credentialId, ...(signal && { signal }) });

describe("a genuine response", () => {
  test("setup returns an ID that unlock accepts", async () => {
    const id = await setup();

    expect(id).toMatch(/^[\w-]+$/);
    await expect(unlock(id)).resolves.toBeUndefined();
  });

  test("setup asks for a private, built-in, verified credential", async () => {
    const create = vi.spyOn(navigator.credentials, "create");
    await setup();
    await setup();

    const [first, second] = create.mock.calls.map(([options]) => options?.publicKey);
    expect(first).toMatchObject({
      rp: { id: rpId, name: "Acme" },
      user: { name: "Acme lock", displayName: "Acme lock" },
      pubKeyCredParams: [
        { type: "public-key", alg: -7 },
        { type: "public-key", alg: -257 },
      ],
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        residentKey: "discouraged",
        userVerification: "required",
      },
      attestation: "none",
      timeout: 60_000,
    });
    expect(first?.challenge.byteLength).toBe(32);
    expect(first?.user.id.byteLength).toBe(32);
    expect(first?.challenge).not.toEqual(second?.challenge);
    expect(first?.user.id).not.toEqual(second?.user.id);
  });

  test("unlock asks for the stored credential and a verified user", async () => {
    const id = await setup();
    const get = vi.spyOn(navigator.credentials, "get");
    await unlock(id);
    await unlock(id);

    const [first, second] = get.mock.calls.map(([options]) => options?.publicKey);
    expect(first).toMatchObject({ rpId, userVerification: "required", timeout: 60_000 });
    expect(first?.allowCredentials).toMatchObject([
      { type: "public-key", transports: ["internal"] },
    ]);
    expect(first?.challenge).not.toEqual(second?.challenge);
  });

  test("prompts start in the same task as the click", () => {
    const create = vi.spyOn(navigator.credentials, "create");
    const get = vi.spyOn(navigator.credentials, "get");

    setup().catch(() => undefined);
    unlock("abc").catch(() => undefined);

    expect(create).toHaveBeenCalledOnce();
    expect(get).toHaveBeenCalledOnce();
  });
});

describe("response checks", () => {
  const cases: [string, (raw: RawResponse) => void][] = [
    ["another type", changeClientData({ type: "payment.get" })],
    ["another challenge", changeClientData({ challenge: "AAAA" })],
    ["another origin", changeClientData({ origin: "https://evil.example" })],
    ["another RP ID", changeByte(0, 0)],
    ["no user presence", changeByte(FLAGS, 0x04)],
    ["no user verification", changeByte(FLAGS, 0x01)],
    [
      "unreadable client data",
      (raw) => {
        raw.response.clientDataJSON = new ArrayBuffer(3);
      },
    ],
  ];

  test.each(cases)("setup rejects %s", async (_name, change) => {
    vi.spyOn(crypto.subtle, "digest").mockResolvedValue(new Uint8Array(32).fill(7).buffer);
    tamper("create", change);

    await expect(setup()).rejects.toMatchObject({ code: "verification-failed" });
  });

  test("setup rejects a genuine unlock response, and unlock a genuine setup response", async () => {
    const id = await setup();
    tamper("create", changeClientData({ type: "webauthn.get" }));
    tamper("get", changeClientData({ type: "webauthn.create" }));

    await expect(setup()).rejects.toMatchObject({ code: "verification-failed" });
    await expect(unlock(id)).rejects.toMatchObject({ code: "verification-failed" });
  });

  test.each(cases)("unlock rejects %s", async (_name, change) => {
    vi.spyOn(crypto.subtle, "digest").mockResolvedValue(new Uint8Array(32).fill(7).buffer);
    const id = await setup();
    tamper("get", change);

    await expect(unlock(id)).rejects.toMatchObject({ code: "verification-failed" });
  });

  test("unlock rejects another credential", async () => {
    const id = await setup();
    tamper("get", (raw) => {
      raw.rawId = new ArrayBuffer(16);
    });

    await expect(unlock(id)).rejects.toMatchObject({ code: "verification-failed" });
  });

  test("an empty response is rejected", async () => {
    vi.spyOn(navigator.credentials, "get").mockResolvedValue(null);

    await expect(unlock("abc")).rejects.toMatchObject({ code: "verification-failed" });
  });
});

describe("errors", () => {
  test.each([
    ["NotAllowedError", "cancelled"],
    ["SecurityError", "invalid-domain"],
    ["AbortError", "aborted"],
    ["InvalidStateError", "unknown"],
  ])("%s becomes %s and keeps the cause", async (name, code) => {
    const cause = new DOMException("browser message", name);
    vi.spyOn(navigator.credentials, "get").mockRejectedValue(cause);

    await expect(unlock("abc")).rejects.toMatchObject({ name: "UnlockError", code, cause });
  });

  test("an insecure page is reported before any prompt", async () => {
    vi.stubGlobal("isSecureContext", false);
    const create = vi.spyOn(navigator.credentials, "create");

    await expect(setup()).rejects.toMatchObject({ code: "insecure-context" });
    expect(await authenticator.checkSupport()).toMatchObject({ code: "insecure-context" });
    expect(create).not.toHaveBeenCalled();
  });

  test("a browser without WebAuthn is unsupported", async () => {
    vi.stubGlobal("PublicKeyCredential", undefined);

    await expect(unlock("abc")).rejects.toMatchObject({ code: "unsupported" });
    expect(await authenticator.checkSupport()).toMatchObject({ code: "unsupported" });
  });
});

describe("checkSupport", () => {
  test("returns null when a built-in authenticator exists", async () => {
    expect(await authenticator.checkSupport()).toBeNull();
  });

  test("is unsupported without one, or when the browser cannot tell", async () => {
    fake.behavior = "unsupported";
    expect(await authenticator.checkSupport()).toMatchObject({ code: "unsupported" });

    vi.spyOn(
      PublicKeyCredential,
      "isUserVerifyingPlatformAuthenticatorAvailable",
    ).mockRejectedValue(new Error("broken"));
    expect(await authenticator.checkSupport()).toMatchObject({ code: "unsupported" });
  });
});

describe("stopping", () => {
  function neverEnds(method: "create" | "get" = "get") {
    return vi.spyOn(navigator.credentials, method).mockImplementation(
      (options?: { signal?: AbortSignal }) =>
        new Promise<never>((_resolve, reject) => {
          options?.signal?.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError")),
          );
        }),
    );
  }

  test("a second prompt aborts the first", async () => {
    neverEnds();
    const first = unlock("abc");
    const second = setup();

    await expect(first).rejects.toMatchObject({ code: "aborted" });
    await expect(second).resolves.toEqual(expect.any(String));
  });

  test("the caller's signal aborts an open setup prompt", async () => {
    neverEnds("create");
    const controller = new AbortController();
    const pending = setup(controller.signal);
    controller.abort();

    await expect(pending).rejects.toMatchObject({ code: "aborted" });
  });

  test("a finished prompt leaves no listener on the caller's signal", async () => {
    const { signal } = new AbortController();
    const added = vi.spyOn(signal, "addEventListener");
    const removed = vi.spyOn(signal, "removeEventListener");

    await unlock(await setup(signal), signal);

    expect(added).toHaveBeenCalledTimes(2);
    expect(removed.mock.calls.map(([, listener]) => listener)).toEqual(
      added.mock.calls.map(([, listener]) => listener),
    );
  });

  test("the caller's signal aborts a prompt", async () => {
    neverEnds();
    const controller = new AbortController();
    const pending = unlock("abc", controller.signal);
    controller.abort();

    await expect(pending).rejects.toMatchObject({ code: "aborted" });
  });

  test("an aborted signal opens no prompt", async () => {
    const get = neverEnds();

    await expect(unlock("abc", AbortSignal.abort())).rejects.toMatchObject({ code: "aborted" });
    expect(get).not.toHaveBeenCalled();
  });

  test("a response that arrives after an abort is ignored", async () => {
    const id = await setup();
    const controller = new AbortController();
    tamper("get", () => controller.abort());

    await expect(unlock(id, controller.signal)).rejects.toMatchObject({ code: "aborted" });
  });
});

describe("forget", () => {
  test("tells the browser the credential is gone, and ignores failure", async () => {
    const signal = vi.fn().mockRejectedValue(new Error("no"));
    Object.assign(PublicKeyCredential, { signalUnknownCredential: signal });

    authenticator.forget({ rpId, credentialId: "abc" });
    await Promise.resolve();

    expect(signal).toHaveBeenCalledWith({ rpId, credentialId: "abc" });
  });

  test("does nothing in browsers without the signal", () => {
    expect(() => authenticator.forget({ rpId, credentialId: "abc" })).not.toThrow();
  });
});
