import { describe, expect, test, vi } from "vitest";
import { fake, keepPromptOpen, MINUTE, start, startUnlocked } from "../../test/engine-setup.ts";
import { verify } from "./verify.ts";

describe("verify", () => {
  test("opens the prompt before it returns, so the click still counts", async () => {
    const { engine } = await startUnlocked();
    const get = vi.spyOn(navigator.credentials, "get");
    const result = verify(engine);

    expect(get).toHaveBeenCalledOnce();
    expect(await result).toBe(true);
  });

  test("does not unlock content", async () => {
    const { engine } = await startUnlocked();
    engine.lock();

    expect(await verify(engine)).toBe(true);
    expect(engine.getStatus()).toBe("locked");
  });

  test("sets up when needed, and setup counts", async () => {
    const engine = start();
    const create = vi.spyOn(navigator.credentials, "create");
    const result = verify(engine);

    expect(create).toHaveBeenCalledOnce();
    expect(await result).toBe(true);
    expect(engine.getStatus()).toBe("unlocked");
  });

  test.each([
    ["cancel", "cancelled"],
    ["fail", "verification-failed"],
  ] as const)(
    "gives the reason after %s to the call first, then to the app",
    async (behavior, code) => {
      const calls: string[] = [];
      const { engine } = await startUnlocked({
        onError: (error) => calls.push(`app ${error.code}`),
      });
      fake.behavior = behavior;

      expect(await verify(engine, { onError: (error) => calls.push(`call ${error.code}`) })).toBe(
        false,
      );
      expect(calls).toEqual([`call ${code}`, `app ${code}`]);
    },
  );

  test("an error thrown in `onError` still gives an answer and reaches the app", async () => {
    const onError = vi.fn();
    const reportError = vi.spyOn(window, "reportError").mockImplementation(() => undefined);
    const { engine } = await startUnlocked({ onError });
    fake.behavior = "cancel";
    const broken = () => {
      throw new Error("broken");
    };

    expect(await verify(engine, { onError: broken })).toBe(false);
    expect(reportError).toHaveBeenCalledOnce();
    expect(onError).toHaveBeenCalledOnce();
  });

  test("says that the device cannot do it, also before support was checked", async () => {
    const engine = start();
    const onError = vi.fn();
    fake.behavior = "unsupported";

    expect(await verify(engine, { onError })).toBe(false);
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: "unsupported" }));
  });

  test("a damaged setup fails with a reason and is not replaced", async () => {
    localStorage.setItem("unlockkit:v1:default:credential", "{");
    const onError = vi.fn();
    const create = vi.spyOn(navigator.credentials, "create");

    expect(await verify(start(), { onError })).toBe(false);
    expect(onError).toHaveBeenCalledOnce();
    expect(create).not.toHaveBeenCalled();
  });

  test("a second call answers false and leaves the open prompt alone", async () => {
    const { engine } = await startUnlocked();
    const onError = vi.fn();
    let approve = () => {};
    const original = navigator.credentials.get.bind(navigator.credentials);
    const get = vi.spyOn(navigator.credentials, "get").mockImplementationOnce(
      (options) =>
        new Promise((resolve) => {
          approve = () => resolve(original(options));
        }),
    );
    const first = verify(engine);

    expect(await verify(engine, { onError })).toBe(false);
    expect(get).toHaveBeenCalledOnce();
    expect(onError).not.toHaveBeenCalled();
    approve();
    expect(await first).toBe(true);
    expect(await verify(engine)).toBe(true);
  });

  test("a lock stops the open prompt without reporting an error", async () => {
    const { engine } = await startUnlocked();
    const onError = vi.fn();
    keepPromptOpen();
    const result = verify(engine, { onError });
    engine.lock();

    expect(await result).toBe(false);
    expect(onError).not.toHaveBeenCalled();
  });
});

describe("the options of verify", () => {
  test("`within` skips the prompt only after a recent verification", async () => {
    const { engine } = await startUnlocked();
    const get = vi.spyOn(navigator.credentials, "get");
    expect(await verify(engine, { within: "1m" })).toBe(true);
    expect(get).not.toHaveBeenCalled();

    vi.advanceTimersByTime(MINUTE);
    fake.behavior = "cancel";
    expect(await verify(engine, { within: "1m" })).toBe(false);
    expect(get).toHaveBeenCalledOnce();
  });

  test("an invalid `within` rejects, because that is a mistake in the code", async () => {
    await expect(verify(start(), { within: 1 })).rejects.toThrow(/`within`/);
  });

  test("`signal` stops the open prompt", async () => {
    const { engine } = await startUnlocked();
    const controller = new AbortController();
    const onError = vi.fn();
    keepPromptOpen();
    const result = verify(engine, { signal: controller.signal, onError });
    controller.abort();

    expect(await result).toBe(false);
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: "aborted" }));
  });

  test("an aborted signal opens nothing, even after a recent verification", async () => {
    const { engine } = await startUnlocked();
    const get = vi.spyOn(navigator.credentials, "get");
    const signal = AbortSignal.abort();

    expect(await verify(engine, { signal, within: "5m" })).toBe(false);
    expect(get).not.toHaveBeenCalled();
  });
});
