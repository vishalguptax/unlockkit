import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createFakeAuthenticator, type FakeAuthenticator } from "../testing/index.ts";
import { type ConfirmRequest, createConfirm } from "./confirm.ts";
import { createEngine, type Engine } from "./engine.ts";

let fake: FakeAuthenticator;
let engine: Engine;
let open: ConfirmRequest[];
const close = vi.fn();
const onError = vi.fn();
let confirm: ReturnType<typeof createConfirm>;

beforeEach(() => {
  localStorage.clear();
  fake = createFakeAuthenticator();
  engine = createEngine(window, { onError });
  open = [];
  confirm = createConfirm(engine, (request) => {
    open.push(request);
    return close;
  });
});

afterEach(() => {
  engine.destroy();
  fake.restore();
  vi.restoreAllMocks();
  close.mockReset();
  onError.mockReset();
});

async function dialog(number: number): Promise<ConfirmRequest> {
  await vi.waitFor(() => expect(open.length).toBe(number));
  return open[number - 1] as ConfirmRequest;
}

describe("one confirmation", () => {
  test("shows the message, and resolves true only after verification", async () => {
    await engine.setup();
    const get = vi.spyOn(navigator.credentials, "get");
    const result = confirm.ask("Delete account?", { actionLabel: "Delete" });
    const request = await dialog(1);

    expect(request).toMatchObject({
      message: "Delete account?",
      actionLabel: "Delete",
      needsSetup: false,
    });
    expect(get).not.toHaveBeenCalled();
    request.approve();
    request.approve();

    expect(await result).toBe(true);
    expect(get).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
  });

  test.each(["cancel", "fail"] as const)(
    "resolves false when the prompt ends in %s",
    async (behavior) => {
      await engine.setup();
      fake.behavior = behavior;
      const result = confirm.ask("Pay?");
      (await dialog(1)).approve();

      expect(await result).toBe(false);
      expect(close).toHaveBeenCalledOnce();
      expect(onError).toHaveBeenCalledOnce();
    },
  );

  test("resolves false when the dialog is cancelled, even with a prompt open", async () => {
    await engine.setup();
    const result = confirm.ask("Pay?");
    const request = await dialog(1);
    request.approve();
    request.cancel();

    expect(await result).toBe(false);
    expect(close).toHaveBeenCalledOnce();
  });

  test("offers setup when it is missing, and setup counts", async () => {
    const result = confirm.ask("Pay?");
    const request = await dialog(1);
    expect(request.needsSetup).toBe(true);
    request.approve();

    expect(await result).toBe(true);
    expect(engine.hasCredential()).toBe(true);
  });

  test("resolves false without a dialog when the device cannot do it, and says why", async () => {
    fake.behavior = "unsupported";

    expect(await confirm.ask("Pay?")).toBe(false);
    expect(open).toEqual([]);
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: "unsupported" }));
  });
});

describe("within", () => {
  test("skips the dialog after a recent verification only", async () => {
    await engine.setup();
    expect(await confirm.ask("Pay?", { within: "5m" })).toBe(true);
    expect(open).toEqual([]);

    engine.lock();
    const result = confirm.ask("Pay?", { within: "5m" });
    (await dialog(1)).cancel();
    expect(await result).toBe(false);
  });

  test("rejects an invalid duration, because that is a mistake in the code", async () => {
    await expect(confirm.ask("Pay?", { within: 1 })).rejects.toThrow(/`within`/);
  });
});

describe("several at once", () => {
  test("open one at a time, in order", async () => {
    await engine.setup();
    const first = confirm.ask("First");
    const second = confirm.ask("Second");
    const request = await dialog(1);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(open.map(({ message }) => message)).toEqual(["First"]);

    request.cancel();
    expect(await first).toBe(false);
    (await dialog(2)).approve();
    expect(await second).toBe(true);
    expect(open.map(({ message }) => message)).toEqual(["First", "Second"]);
  });

  test("a dialog that fails to open does not block the next one", async () => {
    await engine.setup();
    let broken = true;
    const fragile = createConfirm(engine, (request) => {
      if (broken) throw new Error("render failed");
      request.approve();
      return close;
    });

    await expect(fragile.ask("First")).rejects.toThrow("render failed");
    broken = false;
    expect(await fragile.ask("Second")).toBe(true);
  });
});

test("a dialog that cancels itself while opening is still closed", async () => {
  const instant = createConfirm(engine, (request) => {
    request.cancel();
    return close;
  });

  expect(await instant.ask("Pay?")).toBe(false);
  expect(close).toHaveBeenCalledOnce();
});

describe("stopping", () => {
  test("the caller's signal closes the dialog", async () => {
    const controller = new AbortController();
    const result = confirm.ask("Pay?", { signal: controller.signal });
    await dialog(1);
    controller.abort();

    expect(await result).toBe(false);
    expect(close).toHaveBeenCalledOnce();
  });

  test("an aborted signal opens nothing", async () => {
    expect(await confirm.ask("Pay?", { signal: AbortSignal.abort() })).toBe(false);
    expect(open).toEqual([]);
  });

  test("destroy closes the open dialog and refuses the waiting ones", async () => {
    const first = confirm.ask("First");
    const second = confirm.ask("Second");
    await dialog(1);
    confirm.destroy();

    expect(await Promise.all([first, second])).toEqual([false, false]);
    expect(close).toHaveBeenCalledOnce();
    expect(open.length).toBe(1);
  });
});
