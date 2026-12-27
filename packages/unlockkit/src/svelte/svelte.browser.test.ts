import { flushSync, mount, tick, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { type AppSpec, describeAdapter, type MountApp } from "../../test/adapter-behaviour.ts";
import type { VerifyOptions } from "../core/verify.ts";
import { createLock } from "../create-lock.ts";
import { createFakeAuthenticator, type FakeAuthenticator } from "../testing/index.ts";
import { getRuntime } from "../ui/runtime.ts";
import { confirm, type LockStatus, type UseLockResult } from "./lib/index.ts";
import Account from "./test/Account.svelte";
import App from "./test/App.svelte";
import Broken from "./test/Broken.svelte";
import { createProps } from "./test/props.svelte.ts";
import SignOut from "./test/SignOut.svelte";

function mountApp(target: HTMLElement, initial: AppSpec) {
  let lock: UseLockResult | undefined;
  const props = createProps<{ spec: AppSpec; onLock(current: UseLockResult): void }>({
    spec: initial,
    onLock: (current) => {
      lock = current;
    },
  });
  const app = mount(App, { target, props });
  flushSync();
  return {
    app,
    props,
    status: () => lock?.status ?? "pending",
    verify: async (options?: VerifyOptions) => lock?.verify(options) ?? false,
  };
}

const mountSvelte: MountApp = (container, initial) => {
  const { app, props, status, verify } = mountApp(container, initial);
  return {
    async update(spec) {
      props.spec = spec;
      await tick();
    },
    unmount: () => unmount(app),
    confirm,
    verify,
    status,
  };
};

describeAdapter("Svelte", mountSvelte);

describe("Svelte only", () => {
  let fake: FakeAuthenticator;
  let container: HTMLElement;
  let app: object | undefined;
  const onContent = vi.fn<AppSpec["onContent"]>();

  beforeEach(() => {
    localStorage.clear();
    getRuntime().engine.reset();
    fake = createFakeAuthenticator();
    container = document.createElement("div");
    document.body.append(container);
    onContent.mockClear();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  afterEach(async () => {
    if (app) await unmount(app);
    app = undefined;
    container.remove();
    fake.restore();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const input = () => container.querySelector<HTMLInputElement>("[data-content]");
  function start(locks: AppSpec["locks"], config: AppSpec["config"]) {
    const mounted = mountApp(container, { locks, onContent, ...(config && { config }) });
    app = mounted.app;
    return (next: AppSpec["config"], nextLocks = locks) =>
      flushSync(() => {
        mounted.props.spec = { locks: nextLocks, onContent, ...(next && { config: next }) };
      });
  }
  async function setUp() {
    await getRuntime().engine.setup();
    await vi.waitFor(() => expect(input()?.checkVisibility()).toBe(true));
  }

  test.each([
    ["accountId", { accountId: "b" }],
    ["persist", { accountId: "a", persist: "memory" }],
  ] as const)("a changed %s destroys content that keepMounted kept", async (_, next) => {
    const update = start([{ keepMounted: true }], { accountId: "a" });
    await setUp();
    const first = input();
    if (first) first.value = "draft of a";

    update(next);
    expect(input()).toBeNull();
    await setUp();
    expect(input()).not.toBe(first);
    expect(input()?.value).toBe("");
  });

  test("going back to a locked account does not create its kept content", async () => {
    const update = start([{ keepMounted: true }], { accountId: "a" });
    await setUp();
    getRuntime().engine.lock();
    update({ accountId: "b" });
    onContent.mockClear();

    update({ accountId: "a" });
    await vi.waitFor(() => expect(container.textContent).toContain("Unlock"));
    expect(onContent).not.toHaveBeenCalledWith("created", 0);
  });

  test("an error in another component does not keep content visible", async () => {
    // Svelte reports the error as an uncaught one.
    const ignore = (event: Event) => event.preventDefault();
    app = mount(Broken, { target: container });
    await setUp();
    window.addEventListener("error", ignore);
    getRuntime().engine.lock();
    expect(input()?.checkVisibility() ?? false).toBe(false);
    try {
      flushSync();
    } catch (cause) {
      expect(cause).toMatchObject({ message: expect.stringContaining("broken") });
    }
    window.removeEventListener("error", ignore);

    expect(input()?.checkVisibility() ?? false).toBe(false);
  });

  test("a lock in a child's onMount reaches the config's account", async () => {
    const outside = createLock({ accountId: "b" });
    await outside.setup();
    app = mount(SignOut, { target: container });

    await vi.waitFor(() => expect(container.textContent).toContain("Unlock"));
    expect(input()).toBeNull();
  });

  test("options that are undefined keep the defaults of the config", async () => {
    const unset = { after: undefined, maxAge: undefined, setup: undefined };
    vi.useFakeTimers({ now: 1_800_000_000_000, toFake: ["Date"] });
    start([unset], { after: "1m", maxAge: undefined });
    await setUp();

    vi.setSystemTime(Date.now() + 60_000);
    window.dispatchEvent(new Event("focus"));
    await vi.waitFor(() => expect(input()).toBeNull());
  });

  test("without any limits set, the built-in idle limit applies", async () => {
    vi.useFakeTimers({ now: 1_800_000_000_000, toFake: ["Date"] });
    start([{ after: undefined }], { after: undefined });
    await setUp();

    vi.setSystemTime(Date.now() + 5 * 60_000);
    window.dispatchEvent(new Event("focus"));
    await vi.waitFor(() => expect(input()).toBeNull());
  });

  test("settings that turn invalid hide content and report the mistake", async () => {
    const update = start([{}], { after: "5m" });
    await setUp();

    expect(() => update({ after: "1s" })).toThrow(/after/);
    await vi.waitFor(() => expect(input()).toBeNull());
    update({ after: "5m" });
    await vi.waitFor(() => expect(input()).not.toBeNull());
  });

  test("a lock whose duration turns invalid hides content and reports the mistake", async () => {
    const update = start([{ after: "5m" }], {});
    await setUp();

    expect(() => update({}, [{ after: "1s" }])).toThrow(/after/);
    await vi.waitFor(() => expect(input()).toBeNull());
    update({}, [{ after: "5m" }]);
    await vi.waitFor(() => expect(input()).not.toBeNull());
  });

  test("removing the config cancels an open custom confirm dialog", async () => {
    const update = start([], { customConfirm: true });
    const result = confirm("Pay?");
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(document.querySelector("dialog [data-approve]")),
    );

    update(undefined);
    expect(await result).toBe(false);
    expect(document.querySelector("dialog")).toBeNull();
  });

  test("a config that replaces another one is applied", async () => {
    const update = start([{}], { text: { setup: "First" } });
    await vi.waitFor(() => expect(container.textContent).toContain("First"));
    update(undefined);
    update({ text: { setup: "Second" } });

    await vi.waitFor(() => expect(container.textContent).toContain("Second"));
    expect(console.warn).not.toHaveBeenCalledWith(expect.stringContaining("Only one"));
  });

  test("content with a long outro is hidden at once, and stays with its account", async () => {
    const seen: [string, LockStatus][] = [];
    const props = createProps({
      accountId: "a",
      onRender(accountId: string) {
        seen.push([accountId, getRuntime().engine.getStatus()]);
        return `secret of ${accountId}`;
      },
    });
    app = mount(Account, { target: container, props });
    const secret = () => container.querySelector("p");
    flushSync();
    await getRuntime().engine.setup();
    await vi.waitFor(() => expect(secret()?.checkVisibility()).toBe(true));

    getRuntime().engine.lock();
    flushSync();
    expect(secret()?.checkVisibility()).not.toBe(true);

    flushSync(() => {
      props.accountId = "b";
    });
    await vi.waitFor(() => expect(container.textContent).toContain("Set up"));
    expect(container.textContent).not.toContain("secret of b");
    expect(seen).toEqual([["a", "unlocked"]]);
  });
});
