import { describe, expect, test, vi } from "vitest";
import { act, fromOtherTab, KEY, MINUTE, start, startUnlocked } from "../../test/engine-setup.ts";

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

describe("engines and tabs together", () => {
  test("a lock in one engine ends the session in another on the same page", async () => {
    const { listener } = await startUnlocked();
    start().lock();

    expect(listener).toHaveBeenCalled();
  });

  test("another account is not affected", async () => {
    const { engine } = await startUnlocked();
    const before = engine.getGeneration();
    start({ accountId: "other" }).reset();

    expect([engine.getStatus(), engine.getGeneration()]).toEqual(["unlocked", before]);
  });

  test("a session in memory tells other tabs about a lock", async () => {
    const { engine } = await startUnlocked({ persist: "memory" });
    const frame = document.createElement("iframe");
    document.body.append(frame);
    const heard = new Promise<void>((resolve) =>
      frame.contentWindow?.addEventListener("storage", ({ key }) => {
        if (key === `${KEY}:session`) resolve();
      }),
    );
    engine.lock();

    await heard;
    expect(localStorage.getItem(`${KEY}:session`)).toBeNull();
    frame.remove();
  });

  test("setup in another tab does not discard content, and a reset does", async () => {
    const { engine } = await startUnlocked();
    const before = engine.getGeneration();
    const key = `${KEY}:credential`;
    window.dispatchEvent(new StorageEvent("storage", { key, newValue: "{}" }));
    expect(engine.getGeneration()).toBe(before);

    window.dispatchEvent(new StorageEvent("storage", { key, newValue: null }));
    expect(engine.getGeneration()).not.toBe(before);
  });
});
