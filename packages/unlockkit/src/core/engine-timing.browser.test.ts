import { describe, expect, test, vi } from "vitest";
import {
  act,
  fake,
  hide,
  KEY,
  keepPromptOpen,
  long,
  MINUTE,
  START,
  short,
  start,
  startUnlocked,
  stayActive,
} from "../../test/engine-setup.ts";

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

test("an expired session on optional content does not keep a timer running", async () => {
  const engine = start({ setup: "optional" });
  engine.subscribe(() => undefined);
  engine.markVerified();
  vi.advanceTimersByTime(5 * MINUTE);

  expect(vi.getTimerCount()).toBe(0);
});

test("an idle limit that passed during sleep also ends the time of the last confirmation", async () => {
  const { engine } = await startUnlocked(short);
  expect(await engine.verifyAction()).toBe(true);
  vi.setSystemTime(Date.now() + 2 * MINUTE);

  expect(engine.wasVerifiedWithin(10 * MINUTE)).toBe(false);
});
