import { describe, expect, test, vi } from "vitest";
import {
  fake,
  fromOtherTab,
  KEY,
  MINUTE,
  START,
  start,
  startUnlocked,
} from "../../test/engine-setup.ts";
import type { Engine } from "./types.ts";

test("lock stops an open unlock prompt", async () => {
  const { engine } = await startUnlocked();
  engine.lock();
  const pending = engine.unlock();
  engine.lock();

  expect(await pending).toBe(false);
  expect(engine.getStatus()).toBe("locked");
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

test("a prompt that ignores being stopped does not block the lock", async () => {
  const { engine } = await startUnlocked();
  engine.lock();
  vi.spyOn(navigator.credentials, "get").mockImplementationOnce(() => new Promise(() => undefined));
  const result = engine.unlock();
  expect(engine.getStatus()).toBe("verifying");
  engine.lock();

  expect(await result).toBe(false);
  expect(engine.getStatus()).toBe("locked");
});
