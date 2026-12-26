import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createFakeAuthenticator, type FakeAuthenticator } from "../testing/index.ts";
import { type ConfirmRequest, createConfirm } from "./confirm.ts";
import { createEngine } from "./engine.ts";
import type { Engine } from "./types.ts";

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

  test("cancelling the dialog closes the system prompt", async () => {
    await engine.setup();
    const get = vi
      .spyOn(navigator.credentials, "get")
      .mockImplementation(() => new Promise(() => undefined));
    const result = confirm.ask("Pay?");
    const request = await dialog(1);
    request.approve();
    const signal = get.mock.calls[0]?.[0]?.signal;
    expect(signal?.aborted).toBe(false);

    request.cancel();

    expect(signal?.aborted).toBe(true);
    expect(await result).toBe(false);
  });

  test("clicks after the answer do nothing", async () => {
    await engine.setup();
    const get = vi.spyOn(navigator.credentials, "get");
    const result = confirm.ask("Pay?");
    const request = await dialog(1);
    request.cancel();
    request.cancel();
    request.approve();

    expect(await result).toBe(false);
    expect(close).toHaveBeenCalledOnce();
    // The next question ends after anything the late click could have started.
    const next = confirm.ask("Again?");
    (await dialog(2)).approve();
    expect(await next).toBe(true);
    expect(get).toHaveBeenCalledOnce();
    expect(onError).not.toHaveBeenCalled();
  });

  test("still asks when the device reports no support but was set up", async () => {
    await engine.setup();
    fake.behavior = "unsupported";
    const result = confirm.ask("Pay?");
    const request = await dialog(1);
    expect(request.needsSetup).toBe(false);
    request.cancel();

    expect(await result).toBe(false);
  });

  test("offers setup when it is missing, and setup counts", async () => {
    const result = confirm.ask("Pay?");
    const request = await dialog(1);
    expect(request.needsSetup).toBe(true);
    request.approve();

    expect(await result).toBe(true);
    expect(engine.getSetupState() === "ready").toBe(true);
  });

  test("resolves false without a dialog when the device cannot do it, and says why", async () => {
    fake.behavior = "unsupported";

    expect(await confirm.ask("Pay?")).toBe(false);
    expect(open).toEqual([]);
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: "unsupported" }));
  });
});

test("a damaged credential fails with a reason instead of offering setup", async () => {
  localStorage.setItem("unlockkit:v1:default:credential", "{");

  expect(await confirm.ask("Pay?")).toBe(false);
  expect(open).toEqual([]);
  expect(onError).toHaveBeenCalledOnce();
});

test("a dialog that fails to close still answers and frees the queue", async () => {
  await engine.setup();
  const onWindowError = vi.fn((event: ErrorEvent) => event.preventDefault());
  window.addEventListener("error", onWindowError);
  close.mockImplementationOnce(() => {
    throw new Error("cleanup failed");
  });
  const controller = new AbortController();
  const first = confirm.ask("First", { signal: controller.signal });
  await dialog(1);
  controller.abort();

  expect(await first).toBe(false);
  expect(onWindowError).toHaveBeenCalledOnce();
  window.removeEventListener("error", onWindowError);
  const second = confirm.ask("Second");
  (await dialog(2)).cancel();
  expect(await second).toBe(false);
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
    // Takes the same steps in a queue of its own and starts last, so once it has opened,
    // the second question would have opened too if it did not wait.
    const bystander = createConfirm(engine, (other) => {
      other.cancel();
      return () => undefined;
    });
    await bystander.ask("Elsewhere");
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

    const { signal } = new AbortController();
    const added = vi.spyOn(signal, "addEventListener");
    const removed = vi.spyOn(signal, "removeEventListener");
    await expect(fragile.ask("First", { signal })).rejects.toThrow("render failed");
    expect(added).toHaveBeenCalledOnce();
    expect(removed).toHaveBeenCalledOnce();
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

test("an account change cancels the open dialog and the waiting ones", async () => {
  await engine.setup();
  const first = confirm.ask("Pay as A");
  const second = confirm.ask("Pay as A again");
  await dialog(1);
  engine.configure({ onError, accountId: "b" });

  expect(await Promise.all([first, second])).toEqual([false, false]);
  expect(open.length).toBe(1);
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

  test("an abort while support is being checked opens nothing", async () => {
    let answer = (_supported: boolean) => {};
    const check = vi
      .spyOn(PublicKeyCredential, "isUserVerifyingPlatformAuthenticatorAvailable")
      .mockReturnValue(
        new Promise((resolve) => {
          answer = resolve;
        }),
      );
    const controller = new AbortController();
    const result = confirm.ask("Pay?", { signal: controller.signal });
    await vi.waitFor(() => expect(check).toHaveBeenCalled());
    controller.abort();
    answer(true);

    // Whichever question opens a dialog first shows whether the aborted one was dropped.
    const later = confirm.ask("Later");
    (await dialog(1)).cancel();
    expect(open.map(({ message }) => message)).toEqual(["Later"]);
    expect(await Promise.all([result, later])).toEqual([false, false]);
  });

  test("a finished question leaves no listener on a long-lived signal", async () => {
    await engine.setup();
    const { signal } = new AbortController();
    const added = vi.spyOn(signal, "addEventListener");
    const removed = vi.spyOn(signal, "removeEventListener");
    const approved = confirm.ask("First", { signal });
    (await dialog(1)).approve();
    await approved;
    const cancelled = confirm.ask("Second", { signal });
    (await dialog(2)).cancel();
    await cancelled;

    expect(added).toHaveBeenCalledTimes(2);
    expect(removed.mock.calls.map(([, listener]) => listener)).toEqual(
      added.mock.calls.map(([, listener]) => listener),
    );
  });

  test("an aborted signal opens nothing", async () => {
    expect(await confirm.ask("Pay?", { signal: AbortSignal.abort() })).toBe(false);
    expect(open).toEqual([]);
  });

  test("an aborted signal is refused even after a recent verification", async () => {
    await engine.setup();

    expect(await confirm.ask("Pay?", { within: "5m", signal: AbortSignal.abort() })).toBe(false);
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
