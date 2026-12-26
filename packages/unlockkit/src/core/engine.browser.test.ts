import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  fake,
  hide,
  KEY,
  keepPromptOpen,
  MINUTE,
  START,
  start,
  startUnlocked,
} from "../../test/engine-setup.ts";
import type { Engine } from "./types.ts";

describe("status before setup", () => {
  test("is pending until support is known, then setup", async () => {
    const engine = start();
    engine.subscribe(() => undefined);

    expect(engine.getStatus()).toBe("pending");
    await vi.waitFor(() => expect(engine.getStatus()).toBe("setup"));
  });

  test("is unsupported on a device that cannot unlock, with recovery at once", async () => {
    fake.behavior = "unsupported";
    const engine = start();
    engine.subscribe(() => undefined);

    await vi.waitFor(() => expect(engine.getStatus()).toBe("unsupported"));
    expect(engine.getDetails()).toMatchObject({ canRecover: true, error: { code: "unsupported" } });
  });

  test("optional content is visible from the start, supported or not", async () => {
    fake.behavior = "unsupported";
    const engine = start();
    engine.subscribe(() => undefined);

    expect(engine.getStatus({ setup: "optional" })).toBe("unlocked");
    await vi.waitFor(() => expect(engine.getStatus()).toBe("unsupported"));
    expect(engine.getStatus({ setup: "optional" })).toBe("unlocked");
  });
});

describe("setup and unlock", () => {
  test("setup counts as verification", async () => {
    const { engine } = await startUnlocked();

    expect(engine.getStatus()).toBe("unlocked");
  });

  test("unlock opens content after a manual lock", async () => {
    const { engine } = await startUnlocked();
    engine.lock();
    expect(engine.getStatus()).toBe("locked");
    expect(engine.getStatus({ setup: "optional" })).toBe("locked");

    const pending = engine.unlock();
    expect(engine.getStatus()).toBe("verifying");
    expect(await pending).toBe(true);
    expect(engine.getStatus()).toBe("unlocked");
  });

  test.each(["cancel", "fail"] as const)("content stays locked after %s", async (behavior) => {
    const onError = vi.fn();
    const { engine } = await startUnlocked({ onError });
    engine.lock();
    fake.behavior = behavior;

    expect(await engine.unlock()).toBe(false);
    expect(engine.getStatus()).toBe("locked");
    expect(onError).toHaveBeenCalledOnce();
  });

  test("setup cannot replace an existing credential", async () => {
    const { engine } = await startUnlocked();
    const before = localStorage.getItem(`${KEY}:credential`);
    engine.lock();
    const create = vi.spyOn(navigator.credentials, "create");

    expect(await engine.setup()).toBe(true);
    expect(create).not.toHaveBeenCalled();
    expect(localStorage.getItem(`${KEY}:credential`)).toBe(before);
  });

  test("unlock uses the domain from setup, not a newly configured one", async () => {
    const { engine } = await startUnlocked({ rpId: "old.example" });
    engine.lock();
    engine.configure({ rpId: "new.example" });
    const get = vi.spyOn(navigator.credentials, "get");

    expect(await engine.unlock()).toBe(true);
    expect(get.mock.calls[0]?.[0]?.publicKey?.rpId).toBe("old.example");
  });

  test("unlock without a credential does nothing", async () => {
    expect(await start().unlock()).toBe(false);
  });

  test("the lock survives a device that stops supporting it", async () => {
    await startUnlocked();
    fake.behavior = "unsupported";
    const reloaded = start();
    reloaded.subscribe(() => undefined);
    reloaded.lock();

    await vi.waitFor(() => expect(reloaded.getDetails().canRecover).toBe(true));
    expect(reloaded.getStatus({ setup: "optional" })).toBe("locked");
  });
});

describe("recovery", () => {
  test("is offered after two failed attempts, and success clears them", async () => {
    const { engine } = await startUnlocked();
    engine.lock();
    fake.behavior = "cancel";
    await engine.unlock();
    expect(engine.getDetails()).toMatchObject({ attempts: 1, canRecover: false });
    await engine.unlock();
    expect(engine.getDetails()).toMatchObject({
      attempts: 2,
      canRecover: true,
      error: { code: "cancelled" },
    });

    fake.behavior = "approve";
    await engine.unlock();
    expect(engine.getDetails()).toEqual({ attempts: 0, canRecover: false, error: null });
  });

  test("a prompt that was aborted is not a failed attempt", async () => {
    const { engine } = await startUnlocked();
    engine.lock();
    vi.spyOn(navigator.credentials, "get").mockRejectedValueOnce(
      new DOMException("replaced", "AbortError"),
    );

    expect(await engine.unlock()).toBe(false);
    expect(engine.getDetails()).toMatchObject({ attempts: 0, error: { code: "aborted" } });
  });

  test.each<[string, (engine: Engine) => void]>([
    ["reset", (engine) => engine.reset()],
    ["an account change", (engine) => engine.configure({ accountId: "b" })],
  ])("%s clears failed attempts and the error", async (_name, change) => {
    const { engine } = await startUnlocked();
    engine.lock();
    fake.behavior = "cancel";
    await engine.unlock();
    await engine.unlock();
    expect(engine.getDetails()).toMatchObject({ attempts: 2, error: { code: "cancelled" } });

    change(engine);

    expect(engine.getDetails()).toEqual({ attempts: 0, canRecover: false, error: null });
  });

  test.each<[string, (engine: Engine) => void]>([
    ["reset", (engine) => engine.reset()],
    ["an account change", (engine) => engine.configure({ accountId: "b" })],
  ])("%s on an unsupported device still says why", async (_name, change) => {
    fake.behavior = "unsupported";
    const engine = start();
    await engine.checkSupport();
    change(engine);

    expect(engine.getDetails()).toMatchObject({ canRecover: true, error: { code: "unsupported" } });
  });

  test("reset tells the browser that the credential is gone", async () => {
    const signalUnknownCredential = vi.fn().mockResolvedValue(undefined);
    Object.assign(PublicKeyCredential, { signalUnknownCredential });
    const { engine } = await startUnlocked({ rpId: "old.example" });
    const { id } = JSON.parse(localStorage.getItem(`${KEY}:credential`) ?? "{}");

    engine.reset();

    expect(id).toEqual(expect.any(String));
    expect(signalUnknownCredential).toHaveBeenCalledExactlyOnceWith({
      rpId: "old.example",
      credentialId: id,
    });
  });

  test("calls the app but never unlocks", async () => {
    const onRecover = vi.fn();
    const { engine } = await startUnlocked({ onRecover });
    engine.lock();

    engine.recover();

    expect(onRecover).toHaveBeenCalledOnce();
    expect(engine.getStatus()).toBe("locked");
  });

  test("a failing recovery is reported", async () => {
    const onError = vi.fn();
    const cause = new Error("offline");
    const engine = start({ onError, onRecover: () => Promise.reject(cause) });
    engine.recover();

    await vi.waitFor(() =>
      expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: "unknown", cause })),
    );
    expect(engine.getDetails().error).toMatchObject({ code: "unknown", cause });
  });

  test("reset removes setup and stops an open prompt", async () => {
    const { engine } = await startUnlocked();
    engine.lock();
    const pending = engine.unlock();

    engine.reset();

    expect(await pending).toBe(false);
    expect(engine.getStatus()).toBe("setup");
    expect(localStorage.length).toBe(0);
  });

  test("a damaged credential locks optional content, offers recovery, and reset clears it", async () => {
    localStorage.setItem(`${KEY}:credential`, "{");
    const engine = start();
    engine.subscribe(() => undefined, { setup: "optional" });

    expect(engine.getStatus({ setup: "optional" })).toBe("locked");
    expect(engine.getDetails().canRecover).toBe(true);
    expect(await engine.unlock()).toBe(false);
    expect(await engine.setup()).toBe(false);

    engine.reset();
    expect(engine.getStatus({ setup: "optional" })).toBe("unlocked");
  });
});

describe("markVerified", () => {
  test("opens content on a device that cannot unlock, until it is idle", async () => {
    fake.behavior = "unsupported";
    const onUnlock = vi.fn();
    const engine = start({ onUnlock });
    engine.subscribe(() => undefined);
    await vi.waitFor(() => expect(engine.getStatus()).toBe("unsupported"));

    engine.markVerified();
    expect(engine.getStatus()).toBe("unlocked");
    expect(engine.wasVerifiedWithin(MINUTE)).toBe(true);
    expect(onUnlock).toHaveBeenCalledOnce();

    vi.advanceTimersByTime(5 * MINUTE);
    expect(engine.getStatus()).toBe("unsupported");
    expect(engine.getDetails().canRecover).toBe(true);
  });

  test("replaces an open prompt and clears failed attempts", async () => {
    const { engine } = await startUnlocked();
    engine.lock();
    fake.behavior = "cancel";
    await engine.unlock();
    const pending = engine.unlock();

    engine.markVerified();

    expect(await pending).toBe(false);
    expect(engine.getStatus()).toBe("unlocked");
    expect(engine.getDetails()).toEqual({ attempts: 0, canRecover: false, error: null });
  });

  test("setup on an unsupported device reports the reason and opens no prompt", async () => {
    fake.behavior = "unsupported";
    const onError = vi.fn();
    const engine = start({ onError });
    engine.subscribe(() => undefined);
    await vi.waitFor(() => expect(engine.getStatus()).toBe("unsupported"));
    const create = vi.spyOn(navigator.credentials, "create");

    expect(await engine.setup()).toBe(false);
    expect(create).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: "unsupported" }));
  });
});

describe("notifications", () => {
  test("onLock and onUnlock follow the defaults", async () => {
    const onLock = vi.fn();
    const onUnlock = vi.fn();
    const { engine } = await startUnlocked({ onLock, onUnlock });
    expect(onUnlock).toHaveBeenCalledOnce();

    vi.advanceTimersByTime(5 * MINUTE);
    expect(onLock).toHaveBeenCalledOnce();
    await engine.unlock();
    expect(onUnlock).toHaveBeenCalledTimes(2);
  });

  test("a page that loads unlocked is not an unlock", async () => {
    await startUnlocked();
    const onUnlock = vi.fn();
    start({ onUnlock }).subscribe(() => undefined);

    expect(onUnlock).not.toHaveBeenCalled();
  });
});

describe("app callbacks that throw", () => {
  const failure = new Error("from the app");
  const explode = () => {
    throw failure;
  };
  let reported: unknown[];
  const onWindowError = (event: ErrorEvent) => {
    event.preventDefault();
    reported.push(event.error);
  };

  beforeEach(() => {
    reported = [];
    window.addEventListener("error", onWindowError);
  });
  afterEach(() => window.removeEventListener("error", onWindowError));

  test("a listener does not stop the others from hearing about a lock", async () => {
    const engine = start();
    engine.subscribe(explode);
    await engine.setup();
    const listener = vi.fn();
    engine.subscribe(listener);

    engine.lock();

    expect(listener).toHaveBeenCalledOnce();
    expect(reported).toContain(failure);
  });

  test("onUnlock does not turn a success into a failure or disable lockOnHide", async () => {
    const onError = vi.fn();
    const { engine } = await startUnlocked({ lockOnHide: true, onUnlock: explode, onError });
    engine.lock();

    expect(await engine.unlock()).toBe(true);
    expect(engine.getDetails().attempts).toBe(0);
    expect(onError).not.toHaveBeenCalled();
    hide("hidden");
    expect(engine.getStatus()).toBe("locked");
  });

  test("onLock does not make lock() throw", async () => {
    const { engine } = await startUnlocked({ onLock: explode });

    expect(() => engine.lock()).not.toThrow();
    expect(engine.getStatus()).toBe("locked");
    expect(reported).toEqual([failure]);
  });

  test("onError and listeners do not leave a prompt marked as open", async () => {
    const engine = start({ onError: explode });
    engine.subscribe(explode);
    await engine.setup();
    engine.lock();
    fake.behavior = "cancel";

    expect(await engine.unlock()).toBe(false);
    expect(engine.getStatus()).toBe("locked");
  });
});

describe("invalid configuration", () => {
  test("is refused as a whole, so locking and accounts keep working", async () => {
    const { engine, listener } = await startUnlocked();

    expect(() => engine.configure({ accountId: "b", after: 1 })).toThrow(/`after`/);
    engine.lock();
    expect(listener).toHaveBeenCalledOnce();
    await engine.unlock();

    engine.configure({ accountId: "b" });
    expect(engine.getStatus()).toBe("setup");
  });
});

test("an invalid `maxAge` is refused too, and the old settings stay", async () => {
  const { engine } = await startUnlocked();

  expect(() => engine.configure({ after: "1m", maxAge: 1 })).toThrow(/`maxAge`/);
  vi.advanceTimersByTime(2 * MINUTE);
  expect(engine.getStatus()).toBe("unlocked");
});

test("callbacks work without any subscriber", async () => {
  const onLock = vi.fn();
  const onUnlock = vi.fn();
  const engine = start({ onLock, onUnlock });
  await engine.setup();
  engine.lock();

  expect(onUnlock).toHaveBeenCalledOnce();
  expect(onLock).toHaveBeenCalledOnce();
});

test("a support check that broke once is tried again", async () => {
  const check = vi
    .spyOn(PublicKeyCredential, "isUserVerifyingPlatformAuthenticatorAvailable")
    .mockRejectedValueOnce(new Error("busy"));
  const engine = start();

  expect(await engine.checkSupport()).toMatchObject({ code: "unsupported" });
  expect(await engine.checkSupport()).toBeNull();
  await engine.checkSupport();
  expect(check).toHaveBeenCalledTimes(2);
});

describe("cleanup", () => {
  test("the last unsubscribe removes every listener and timer", async () => {
    const added: string[] = [];
    const removed: string[] = [];
    for (const target of [window, document]) {
      const { addEventListener, removeEventListener } = target;
      vi.spyOn(target, "addEventListener").mockImplementation((...args: unknown[]) => {
        added.push(String(args[0]));
        Reflect.apply(addEventListener, target, args);
      });
      vi.spyOn(target, "removeEventListener").mockImplementation((...args: unknown[]) => {
        removed.push(String(args[0]));
        Reflect.apply(removeEventListener, target, args);
      });
    }
    const { engine, unsubscribe } = await startUnlocked();
    const second = engine.subscribe(() => undefined);
    expect(vi.getTimerCount()).toBe(1);

    unsubscribe();
    unsubscribe();
    expect(removed).toEqual([]);
    second();

    expect(added.length).toBeGreaterThan(0);
    expect(removed.sort()).toEqual(added.sort());
    expect(vi.getTimerCount()).toBe(0);
  });

  test("a prompt that ends after destroy does not call the app", async () => {
    const onLock = vi.fn();
    const onError = vi.fn();
    const { engine } = await startUnlocked({ onLock, onError });
    keepPromptOpen();
    const pending = engine.verifyAction();
    vi.setSystemTime(START + 60 * MINUTE);
    engine.destroy();

    expect(await pending).toBe(false);
    expect(onLock).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });

  test("destroy stops an open prompt and all notifications", async () => {
    const { engine, listener } = await startUnlocked();
    engine.lock();
    listener.mockClear();
    const pending = engine.unlock();
    listener.mockClear();

    engine.destroy();

    expect(await pending).toBe(false);
    expect(listener).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});

test("invalid durations throw", () => {
  expect(() => start({ after: "1s" })).toThrow(/`after`/);
  expect(() => start().getStatus({ maxAge: 10 })).toThrow(/`maxAge`/);
});
