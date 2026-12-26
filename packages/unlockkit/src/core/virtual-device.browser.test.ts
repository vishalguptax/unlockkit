import { afterEach, beforeEach, expect, test } from "vitest";
import { cdp } from "vitest/browser";
import { createEngine } from "./engine.ts";
import type { Engine } from "./types.ts";

interface DevTools {
  send(method: string, params?: object): Promise<{ authenticatorId: string }>;
}

// Chromium's own WebAuthn code answers here, not the fake authenticator.
const devTools = cdp() as unknown as DevTools;
let authenticatorId: string;
let engine: Engine;
let codes: string[];

beforeEach(async () => {
  localStorage.clear();
  await devTools.send("WebAuthn.enable");
  ({ authenticatorId } = await devTools.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  }));
  codes = [];
  engine = createEngine(window, { onError: ({ code }) => codes.push(code) });
});

afterEach(async () => {
  engine.destroy();
  await devTools.send("WebAuthn.removeVirtualAuthenticator", { authenticatorId });
  await devTools.send("WebAuthn.disable");
});

test("setup, lock, unlock and confirm work with the browser's WebAuthn", async () => {
  expect(await engine.checkSupport()).toBeNull();
  expect(await engine.setup()).toBe(true);
  expect(engine.getStatus()).toBe("unlocked");

  engine.lock();
  expect(engine.getStatus()).toBe("locked");
  expect(await engine.unlock()).toBe(true);
  expect(await engine.verifyAction()).toBe(true);
  expect(codes).toEqual([]);
});

test("content stays locked when the device does not recognise the user", async () => {
  await engine.setup();
  engine.lock();
  await devTools.send("WebAuthn.setUserVerified", { authenticatorId, isUserVerified: false });

  expect(await engine.unlock()).toBe(false);
  expect(engine.getStatus()).toBe("locked");
  expect(codes).toEqual(["cancelled"]);
});

test("a passkey deleted from the device leads to recovery, not a dead end", async () => {
  await engine.setup();
  engine.lock();
  await devTools.send("WebAuthn.clearCredentials", { authenticatorId });

  await engine.unlock();
  await engine.unlock();
  expect(engine.getDetails().canRecover).toBe(true);

  engine.reset();
  expect(await engine.setup()).toBe(true);
  expect(engine.getStatus()).toBe("unlocked");
});

test("a domain that does not belong to the page is reported", async () => {
  engine.configure({ rpId: "example.com", onError: ({ code }) => codes.push(code) });

  expect(await engine.setup()).toBe(false);
  expect(codes).toEqual(["invalid-domain"]);
});
