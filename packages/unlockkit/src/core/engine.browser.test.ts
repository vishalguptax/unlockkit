import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createFakeAuthenticator, type FakeAuthenticator } from "../testing/index.ts";
import { createEngine, type Engine, type EngineConfig } from "./engine.ts";

const MINUTE = 60_000;
const START = 1_800_000_000_000;
const KEY = "unlockkit:v1:default";
const short = { after: "1m" } as const;
const long = { after: "5m" } as const;

let fake: FakeAuthenticator;
let engines: Engine[];

beforeEach(() => {
  vi.useFakeTimers({ now: START, toFake: ["Date", "setTimeout", "clearTimeout"] });
  localStorage.clear();
  fake = createFakeAuthenticator();
  engines = [];
});

afterEach(() => {
  for (const engine of engines) engine.destroy();
  fake.restore();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function start(config: EngineConfig = {}): Engine {
  const engine = createEngine(window, config);
  engines.push(engine);
  return engine;
}

/** An engine that has been set up, with a mounted listener so timers and events are active. */
async function startUnlocked(config: EngineConfig = {}) {
  const engine = start(config);
  const listener = vi.fn();
  const unsubscribe = engine.subscribe(listener);
  expect(await engine.setup()).toBe(true);
  listener.mockClear();
  return { engine, listener, unsubscribe };
}

const act = () => window.dispatchEvent(new Event("pointerdown"));
const fromOtherTab = (key: string | null) =>
  window.dispatchEvent(new StorageEvent("storage", { key }));

/** Stays active for `ms`, with one event every 10 seconds. */
function stayActive(ms: number) {
  for (let elapsed = 0; elapsed < ms; elapsed += 10_000) {
    vi.advanceTimersByTime(10_000);
    act();
  }
}

function hide(state: "hidden" | "visible") {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(state);
  document.dispatchEvent(new Event("visibilitychange"));
}

/** A system prompt that stays open until it is aborted. */
const keepPromptOpen = () =>
  vi.spyOn(navigator.credentials, "get").mockImplementationOnce(
    (options) =>
      new Promise((_resolve, reject) => {
        options?.signal?.addEventListener("abort", () =>
          reject(new DOMException("aborted", "AbortError")),
        );
      }),
  );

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

describe("inactivity", () => {
  test("locks at exactly `after` and tells listeners", async () => {
    const { engine, listener } = await startUnlocked();

    vi.advanceTimersByTime(5 * MINUTE - 1);
    expect(engine.getStatus()).toBe("unlocked");
    expect(listener).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(engine.getStatus()).toBe("locked");
    expect(listener).toHaveBeenCalledOnce();
  });

  test("a short lock stays locked when activity resumes, a long one stays open", async () => {
    const { engine } = await startUnlocked();
    const shortListener = vi.fn();
    engine.subscribe(shortListener, short);

    vi.advanceTimersByTime(MINUTE);
    expect(shortListener).toHaveBeenCalledOnce();
    stayActive(2 * MINUTE);

    expect(engine.getStatus(short)).toBe("locked");
    expect(engine.getStatus(long)).toBe("unlocked");
  });

  test("activity keeps content open, but not past `maxAge`", async () => {
    const { engine } = await startUnlocked({ after: "1m", maxAge: "10m" });

    stayActive(10 * MINUTE - 10_000);
    expect(engine.getStatus()).toBe("unlocked");
    stayActive(10_000);
    expect(engine.getStatus()).toBe("locked");
  });

  test("records activity at most once per second", async () => {
    await startUnlocked();
    const write = vi.spyOn(Storage.prototype, "setItem");

    vi.advanceTimersByTime(1_500);
    act();
    act();
    vi.advanceTimersByTime(500);
    act();

    expect(write).toHaveBeenCalledOnce();
  });

  test("records activity again after exactly one second", async () => {
    await startUnlocked();
    const write = vi.spyOn(Storage.prototype, "setItem");

    vi.advanceTimersByTime(999);
    act();
    expect(write).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    act();
    expect(write).toHaveBeenCalledOnce();
  });

  test.each(["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"])(
    "%s inside the page counts as activity, even when it does not bubble",
    async (name) => {
      const { engine } = await startUnlocked({ after: "1m" });
      const child = document.body.appendChild(document.createElement("div"));

      vi.advanceTimersByTime(40_000);
      child.dispatchEvent(new Event(name, { bubbles: false }));
      child.remove();
      vi.advanceTimersByTime(40_000);

      expect(engine.getStatus()).toBe("unlocked");
    },
  );

  test("a limit longer than the browser's longest timer does not lock early", async () => {
    const { engine } = await startUnlocked({ after: "1000h" });

    vi.advanceTimersByTime(999 * 60 * MINUTE);
    expect(engine.getStatus()).toBe("unlocked");
    vi.advanceTimersByTime(60 * MINUTE);
    expect(engine.getStatus()).toBe("locked");
  });
});

describe("sleep, back/forward cache and clock changes", () => {
  test.each([
    ["focus", () => window.dispatchEvent(new Event("focus"))],
    ["pageshow", () => window.dispatchEvent(new Event("pageshow"))],
    ["visibilitychange", () => document.dispatchEvent(new Event("visibilitychange"))],
    ["the first activity", act],
  ])("locks on %s when timers did not run", async (_name, wake) => {
    const { engine, listener } = await startUnlocked();
    vi.setSystemTime(START + 60 * MINUTE);

    wake();

    expect(listener).toHaveBeenCalledOnce();
    expect(engine.getStatus()).toBe("locked");
  });

  test("a clock that moves back locks, and stays locked when it catches up", async () => {
    const { engine } = await startUnlocked({ after: false });
    vi.setSystemTime(START - 60 * MINUTE);
    window.dispatchEvent(new Event("focus"));
    expect(engine.getStatus()).toBe("locked");

    vi.setSystemTime(START + 1);
    window.dispatchEvent(new Event("focus"));
    expect(engine.getStatus()).toBe("locked");
  });
});

test.each([
  ["focus", () => window.dispatchEvent(new Event("focus"))],
  ["activity", act],
])(
  "a clock that moves behind the last activity locks for good, noticed on %s",
  async (_name, notice) => {
    const { engine } = await startUnlocked({ after: false });
    vi.advanceTimersByTime(10 * MINUTE);
    act();
    vi.setSystemTime(START + 5 * MINUTE);
    notice();
    expect(engine.getStatus()).toBe("locked");

    vi.setSystemTime(START + 11 * MINUTE);
    expect(engine.getStatus()).toBe("locked");
  },
);

describe("lockOnHide", () => {
  test("locks when the tab is hidden, only if asked", async () => {
    const { engine } = await startUnlocked();
    hide("hidden");
    expect(engine.getStatus()).toBe("unlocked");

    engine.configure({ lockOnHide: true });
    hide("hidden");
    expect(engine.getStatus()).toBe("locked");
  });

  test("ignores a tab hidden by the system prompt", async () => {
    const { engine } = await startUnlocked({ lockOnHide: true });
    const pending = engine.unlock();
    hide("hidden");
    hide("visible");

    expect(await pending).toBe(true);
    expect(engine.getStatus()).toBe("unlocked");
  });
});

describe("lockOnHide around prompts and routes", () => {
  test("locks when a prompt ends and the tab stays hidden", async () => {
    const { engine } = await startUnlocked({ lockOnHide: true });
    fake.behavior = "cancel";
    const pending = engine.verifyAction();
    hide("hidden");
    await pending;
    expect(engine.getStatus()).toBe("unlocked");

    vi.advanceTimersByTime(1_000);
    expect(engine.getStatus()).toBe("locked");
  });

  test("also when the browser froze timers until the tab came back", async () => {
    const { engine } = await startUnlocked({ lockOnHide: true });
    const pending = engine.verifyAction();
    hide("hidden");
    await pending;
    vi.setSystemTime(START + MINUTE);
    hide("visible");

    expect(engine.getStatus()).toBe("locked");
  });

  test("a tab that comes back within a second stays open", async () => {
    const { engine } = await startUnlocked({ lockOnHide: true });
    const pending = engine.verifyAction();
    hide("hidden");
    await pending;
    vi.advanceTimersByTime(999);
    hide("visible");
    vi.advanceTimersByTime(MINUTE);

    expect(engine.getStatus()).toBe("unlocked");
  });

  test("a prompt that ends in a visible tab does not lock", async () => {
    const { engine } = await startUnlocked({ lockOnHide: true });
    hide("visible");
    await engine.verifyAction();
    vi.advanceTimersByTime(MINUTE);

    expect(engine.getStatus()).toBe("unlocked");
  });

  test("a new prompt in a hidden tab starts the wait again when it ends", async () => {
    const { engine } = await startUnlocked({ lockOnHide: true });
    const first = engine.verifyAction();
    hide("hidden");
    await first;
    keepPromptOpen();
    const controller = new AbortController();
    const second = engine.verifyAction(controller.signal);
    vi.advanceTimersByTime(5_000);
    expect(engine.getStatus()).toBe("unlocked");

    controller.abort();
    await second;
    vi.advanceTimersByTime(999);
    expect(engine.getStatus()).toBe("unlocked");
    vi.advanceTimersByTime(1);
    expect(engine.getStatus()).toBe("locked");
  });

  test("turning it off cancels a lock that was about to happen", async () => {
    const { engine } = await startUnlocked({ lockOnHide: true });
    const pending = engine.verifyAction();
    hide("hidden");
    await pending;
    engine.configure({});
    vi.advanceTimersByTime(MINUTE);

    expect(engine.getStatus()).toBe("unlocked");
  });

  test("destroy leaves nothing behind that could lock later", async () => {
    const { engine } = await startUnlocked({ lockOnHide: true });
    const pending = engine.verifyAction();
    hide("hidden");
    await pending;
    engine.destroy();
    expect(vi.getTimerCount()).toBe(0);
    hide("hidden");

    expect(localStorage.getItem(`${KEY}:session`)).not.toBeNull();
  });

  test.each(["from the start", "later"])(
    "works when nothing was ever mounted and it is turned on %s",
    async (when) => {
      await startUnlocked();
      const engine = start({ lockOnHide: when === "from the start" });
      if (when === "later") engine.configure({ lockOnHide: true });
      expect(engine.getStatus()).toBe("unlocked");
      hide("hidden");

      expect(engine.getStatus()).toBe("locked");
    },
  );

  test("works while nothing is mounted", async () => {
    const { engine, unsubscribe } = await startUnlocked({ lockOnHide: true });
    unsubscribe();
    hide("hidden");

    expect(engine.getStatus()).toBe("locked");
  });
});

describe("sessions kept in memory", () => {
  test.each(["lock", "reset"] as const)(
    "%s also ends a session stored before the switch",
    async (action) => {
      const { engine } = await startUnlocked();
      engine.configure({ persist: "memory" });
      engine[action]();
      engine.configure({});

      expect(engine.getStatus()).not.toBe("unlocked");
    },
  );

  test("a reset in another tab ends the session here", async () => {
    const { engine } = await startUnlocked({ persist: "memory" });
    start({ persist: "memory" }).reset();
    fromOtherTab(`${KEY}:credential`);

    expect(engine.getStatus()).toBe("setup");
  });
});

describe("a tab that lost its storage", () => {
  test("still follows a lock from another tab", async () => {
    const { engine } = await startUnlocked();
    vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    vi.advanceTimersByTime(2_000);
    act();
    expect(engine.getStatus()).toBe("unlocked");

    fromOtherTab(`${KEY}:session`);
    expect(engine.getStatus()).toBe("locked");
  });

  test("keeps optional content locked", async () => {
    const { engine } = await startUnlocked();
    engine.lock();
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });

    expect(engine.getStatus({ setup: "optional" })).toBe("locked");
  });
});

test("an expired session on optional content does not keep a timer running", async () => {
  const engine = start({ setup: "optional" });
  engine.subscribe(() => undefined);
  engine.markVerified();
  vi.advanceTimersByTime(5 * MINUTE);

  expect(vi.getTimerCount()).toBe(0);
});

test("lock stops an open unlock prompt", async () => {
  const { engine } = await startUnlocked();
  engine.lock();
  const pending = engine.unlock();
  engine.lock();

  expect(await pending).toBe(false);
  expect(engine.getStatus()).toBe("locked");
});

describe("tabs and accounts", () => {
  test("locking one tab locks another", async () => {
    const { engine, listener } = await startUnlocked();
    const other = start();
    expect(other.getStatus()).toBe("unlocked");

    other.lock();
    fromOtherTab(`${KEY}:session`);

    expect(listener).toHaveBeenCalledOnce();
    expect(engine.getStatus()).toBe("locked");
  });

  test("ignores storage events that are not ours", async () => {
    const { listener } = await startUnlocked();
    fromOtherTab("theme");

    expect(listener).not.toHaveBeenCalled();
  });

  test("changing the account switches records at once", async () => {
    const { engine, listener } = await startUnlocked();

    engine.configure({ accountId: "b" });
    expect(engine.getStatus()).toBe("setup");
    expect(listener).toHaveBeenCalled();

    engine.configure({});
    expect(engine.getStatus()).toBe("unlocked");
  });

  test("listeners hear about new settings that lock", async () => {
    const { engine, listener } = await startUnlocked();
    vi.advanceTimersByTime(2 * MINUTE);
    expect(listener).not.toHaveBeenCalled();
    engine.configure({ after: "1m" });

    expect(listener).toHaveBeenCalledOnce();
    expect(engine.getStatus()).toBe("locked");
  });

  test("a changed `persist` applies at once", async () => {
    const { engine } = await startUnlocked();
    engine.configure({ persist: "memory" });
    expect(engine.getStatus()).toBe("locked");
    engine.lock();
    localStorage.removeItem(`${KEY}:session`);

    expect(await engine.unlock()).toBe(true);
    expect(engine.getStatus()).toBe("unlocked");
    expect(localStorage.getItem(`${KEY}:session`)).toBeNull();
  });

  test("an account change stops an open action", async () => {
    const { engine } = await startUnlocked();
    const pending = engine.verifyAction();
    engine.configure({ accountId: "b" });

    expect(await pending).toBe(false);
    expect(engine.wasVerifiedWithin(MINUTE)).toBe(false);
  });

  test("setup from an action writes nothing after an account change", async () => {
    const engine = start();
    const pending = engine.verifyAction();
    engine.configure({ accountId: "b" });

    expect(await pending).toBe(false);
    expect(localStorage.length).toBe(0);
  });

  test("a prompt opened for one account cannot unlock another", async () => {
    const { engine } = await startUnlocked();
    engine.lock();
    const pending = engine.unlock();
    engine.configure({ accountId: "b" });

    expect(await pending).toBe(false);
    expect(engine.getStatus()).toBe("setup");
    engine.configure({});
    expect(engine.getStatus()).toBe("locked");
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

describe("blocked storage", () => {
  test("still works in memory and reports once", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    const onError = vi.fn();
    const engine = start({ onError });
    engine.subscribe(() => undefined);
    await vi.waitFor(() => expect(engine.getStatus()).toBe("setup"));

    expect(await engine.setup()).toBe(true);
    expect(engine.getStatus()).toBe("unlocked");
    engine.lock();
    expect(engine.getStatus()).toBe("locked");
    expect(onError).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ code: "storage" }));
  });
});

describe("verifying one action", () => {
  test("does not unlock content", async () => {
    const { engine } = await startUnlocked();
    engine.lock();

    expect(await engine.verifyAction()).toBe(true);
    expect(engine.getStatus()).toBe("locked");
  });

  test("sets up when needed, and that starts a session", async () => {
    const engine = start();

    expect(await engine.verifyAction()).toBe(true);
    expect(engine.getSetupState()).toBe("ready");
    expect(engine.getStatus()).toBe("unlocked");
  });

  test("a failure is reported but does not count toward recovery", async () => {
    const onError = vi.fn();
    const { engine } = await startUnlocked({ onError });
    fake.behavior = "cancel";

    expect(await engine.verifyAction()).toBe(false);
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: "cancelled" }));
    expect(engine.getDetails().attempts).toBe(0);
    expect(engine.getStatus()).toBe("unlocked");
  });

  test.each(["before", "during"])("the caller can stop it %s the prompt", async (when) => {
    const { engine } = await startUnlocked();
    const controller = new AbortController();
    if (when === "before") controller.abort();
    const pending = engine.verifyAction(controller.signal);
    controller.abort();

    expect(await pending).toBe(false);
  });

  test("is remembered for as long as the caller allows, until a lock", async () => {
    const { engine } = await startUnlocked();
    engine.lock();
    expect(engine.wasVerifiedWithin(MINUTE)).toBe(false);

    await engine.verifyAction();
    vi.advanceTimersByTime(MINUTE - 1);
    expect(engine.wasVerifiedWithin(MINUTE)).toBe(true);
    vi.advanceTimersByTime(1);
    expect(engine.wasVerifiedWithin(MINUTE)).toBe(false);
    expect(engine.wasVerifiedWithin(2 * MINUTE)).toBe(true);

    engine.lock();
    expect(engine.wasVerifiedWithin(2 * MINUTE)).toBe(false);
  });

  test.each<[string, (engine: Engine) => void]>([
    ["the account changes", (engine) => engine.configure({ accountId: "b" })],
    ["a reset", (engine) => engine.reset()],
  ])("is forgotten after %s, also when content was locked already", async (_name, change) => {
    const { engine } = await startUnlocked();
    engine.lock();
    await engine.verifyAction();
    expect(engine.wasVerifiedWithin(MINUTE)).toBe(true);

    change(engine);

    expect(engine.wasVerifiedWithin(MINUTE)).toBe(false);
  });

  test("does not count when the clock moved back", async () => {
    const { engine } = await startUnlocked();
    engine.lock();
    await engine.verifyAction();
    vi.setSystemTime(START - 1);

    expect(engine.wasVerifiedWithin(MINUTE)).toBe(false);
  });

  test("is not forgotten when another tab only records activity", async () => {
    const { engine } = await startUnlocked();
    vi.advanceTimersByTime(2 * MINUTE);
    await engine.verifyAction();
    fromOtherTab(`${KEY}:activity`);

    expect(engine.wasVerifiedWithin(MINUTE)).toBe(true);
  });

  test("a finished action leaves no listener on a long-lived signal", async () => {
    const { engine } = await startUnlocked();
    const { signal } = new AbortController();
    const added = vi.spyOn(signal, "addEventListener");
    const removed = vi.spyOn(signal, "removeEventListener");
    await engine.verifyAction(signal);
    fake.behavior = "cancel";
    await engine.verifyAction(signal);

    expect(added).toHaveBeenCalledTimes(2);
    expect(removed.mock.calls.map(([, listener]) => listener)).toEqual(
      added.mock.calls.map(([, listener]) => listener),
    );
  });

  test("is forgotten when content locks from inactivity or another tab", async () => {
    const { engine } = await startUnlocked();
    await engine.verifyAction();
    vi.advanceTimersByTime(5 * MINUTE);
    expect(engine.wasVerifiedWithin(60 * MINUTE)).toBe(false);

    await engine.verifyAction();
    expect(engine.wasVerifiedWithin(60 * MINUTE)).toBe(true);
    start().lock();
    fromOtherTab(`${KEY}:session`);
    expect(engine.wasVerifiedWithin(60 * MINUTE)).toBe(false);
  });

  test("a recent unlock also counts, but not after it expired or was reset", async () => {
    const { engine } = await startUnlocked({ after: "1m" });
    expect(engine.wasVerifiedWithin(10 * MINUTE)).toBe(true);

    vi.advanceTimersByTime(MINUTE);
    expect(engine.wasVerifiedWithin(10 * MINUTE)).toBe(false);
    engine.reset();
    expect(engine.wasVerifiedWithin(10 * MINUTE)).toBe(false);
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
