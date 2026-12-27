// The behaviour every framework adapter must have (spec section 9.2). Each adapter supplies
// `mount`, which renders the described app with its own components.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { LockPolicy, LockStatus } from "../src/core/types.ts";
import type { VerifyOptions } from "../src/core/verify.ts";
import { createLock } from "../src/create-lock.ts";
import { createFakeAuthenticator, type FakeAuthenticator } from "../src/testing/index.ts";
import { getRuntime, type RuntimeConfig } from "../src/ui/runtime.ts";

interface LockSpec extends LockPolicy {
  keepMounted?: boolean;
  page?: boolean;
  /** Render `<button data-custom="<index>">` showing the status, which calls `unlock` or `setup`. */
  customScreen?: boolean;
}

export interface AppSpec {
  /** Wrap the locks in the adapter's config when present. */
  config?: RuntimeConfig & {
    /** App-wide screen: `<button data-default-screen>` showing the status. */
    customScreen?: boolean;
    /** Render `<button data-approve>` with the message, which calls `approve`. */
    customConfirm?: boolean;
  };
  /** Each lock contains `<input data-content="<index>">`. */
  locks: LockSpec[];
  /** Call when the content component of a lock is created or destroyed. */
  onContent(event: "created" | "destroyed", index: number): void;
}

interface MountedApp {
  update(spec: AppSpec): void | Promise<void>;
  unmount(): void | Promise<void>;
  confirm(message: string): Promise<boolean>;
  verify(options?: VerifyOptions): Promise<boolean>;
  status(): LockStatus;
}

export type MountApp = (container: HTMLElement, spec: AppSpec) => MountedApp | Promise<MountedApp>;

const MINUTE = 60_000;

export function describeAdapter(name: string, mount: MountApp): void {
  describe(name, () => {
    let fake: FakeAuthenticator;
    let container: HTMLElement;
    let app: MountedApp | undefined;
    let onContent: ReturnType<typeof vi.fn<AppSpec["onContent"]>>;
    let consoleError: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      vi.useFakeTimers({ now: 1_800_000_000_000, toFake: ["Date"] });
      localStorage.clear();
      getRuntime().engine.reset();
      fake = createFakeAuthenticator();
      container = document.createElement("div");
      document.body.append(container);
      onContent = vi.fn();
      consoleError = vi.spyOn(console, "error");
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
    });

    afterEach(async () => {
      await app?.unmount();
      app = undefined;
      container.remove();
      fake.restore();
      expect(consoleError).not.toHaveBeenCalled();
      vi.restoreAllMocks();
      vi.useRealTimers();
    });

    const spec = (locks: LockSpec[], config?: AppSpec["config"]): AppSpec => ({
      locks,
      onContent,
      ...(config && { config }),
    });
    const content = (index = 0) =>
      container.querySelector<HTMLInputElement>(`[data-content="${index}"]`);
    const visible = (index = 0) => content(index)?.checkVisibility() ?? false;
    const button = (text: string, root: ParentNode = container) =>
      [...root.querySelectorAll("button")].find((b) => !b.hidden && b.textContent === text);
    const click = async (text: string, root?: ParentNode) => {
      await vi.waitFor(() => expect(button(text, root)).toBeDefined());
      button(text, root)?.click();
    };
    async function start(...args: Parameters<typeof spec>) {
      app = await mount(container, spec(...args));
      return app;
    }
    async function startUnlocked(...args: Parameters<typeof spec>) {
      const mounted = await start(...args);
      await click("Set up");
      await vi.waitFor(() => expect(visible()).toBe(true));
      return mounted;
    }
    const lock = () => getRuntime().engine.lock();
    const passTime = (ms: number) => {
      vi.setSystemTime(Date.now() + ms);
      window.dispatchEvent(new Event("focus"));
    };

    test("content is not created before setup, and setup reveals it", async () => {
      await start([{}]);
      await vi.waitFor(() => expect(button("Set up")).toBeDefined());
      expect(onContent).not.toHaveBeenCalled();

      await click("Set up");
      await vi.waitFor(() => expect(visible()).toBe(true));
      expect(container.querySelector(".uk-screen")).toBeNull();
    });

    test("lock destroys content, and unlock creates it again", async () => {
      await startUnlocked([{}]);
      lock();
      await vi.waitFor(() => expect(content()).toBeNull());
      expect(onContent).toHaveBeenLastCalledWith("destroyed", 0);

      await click("Unlock");
      await vi.waitFor(() => expect(visible()).toBe(true));
      expect(onContent).toHaveBeenLastCalledWith("created", 0);
    });

    test("a failed unlock keeps content away", async () => {
      await startUnlocked([{}]);
      lock();
      onContent.mockClear();
      fake.behavior = "cancel";
      await click("Unlock");

      await vi.waitFor(() =>
        expect(container.querySelector('[role="status"]')?.textContent).toMatch(/Try again/),
      );
      expect(onContent).not.toHaveBeenCalledWith("created", 0);
    });

    test("keepMounted keeps form input, hidden and inert", async () => {
      await startUnlocked([{ keepMounted: true }]);
      const input = content() as HTMLInputElement;
      input.value = "draft";
      lock();

      await vi.waitFor(() => expect(visible()).toBe(false));
      expect(content()).toBe(input);
      expect(input.closest("[inert]")).not.toBeNull();
      await click("Unlock");
      await vi.waitFor(() => expect(visible()).toBe(true));
      expect(input.value).toBe("draft");
      expect(input.closest("[inert]")).toBeNull();
    });

    test("keepMounted does not create content before the first unlock", async () => {
      await start([{ keepMounted: true }]);
      await vi.waitFor(() => expect(button("Set up")).toBeDefined());

      expect(onContent).not.toHaveBeenCalled();
    });

    test("two locks share one verification but follow their own limits", async () => {
      await startUnlocked([{ after: "1m" }, { after: "5m" }]);
      expect(visible(1)).toBe(true);

      passTime(MINUTE);
      await vi.waitFor(() => expect(content(0)).toBeNull());
      expect(visible(1)).toBe(true);
    });

    test("changed options apply without creating content again", async () => {
      const mounted = await startUnlocked([{ after: "5m" }]);
      onContent.mockClear();
      await mounted.update(spec([{ after: "1m" }]));
      expect(onContent).not.toHaveBeenCalled();

      passTime(MINUTE);
      await vi.waitFor(() => expect(content()).toBeNull());
    });

    test("optional setup shows content until the lock is on", async () => {
      await start([{ setup: "optional" }]);
      await vi.waitFor(() => expect(visible()).toBe(true));

      await getRuntime().engine.setup();
      lock();
      await vi.waitFor(() => expect(content()).toBeNull());
    });

    test("page fills the viewport", async () => {
      await start([{ page: true }]);

      await vi.waitFor(() => {
        const box = container.querySelector(".uk-screen")?.getBoundingClientRect();
        expect(box?.height).toBe(window.innerHeight);
      });
    });

    test("a custom screen gets the status and working actions", async () => {
      await start([{ customScreen: true }]);
      const custom = () => container.querySelector<HTMLButtonElement>('[data-custom="0"]');
      await vi.waitFor(() => expect(custom()?.textContent).toBe("setup"));
      expect(container.querySelector(".uk-screen")).toBeNull();

      custom()?.click();
      await vi.waitFor(() => expect(visible()).toBe(true));
      lock();
      await vi.waitFor(() => expect(custom()?.textContent).toBe("locked"));
      custom()?.click();
      await vi.waitFor(() => expect(visible()).toBe(true));
    });

    test("config supplies defaults, text and a screen that a lock can replace", async () => {
      const mounted = await start([{}], { after: "1m", text: { setup: "Einrichten" } });
      await click("Einrichten");
      await vi.waitFor(() => expect(visible()).toBe(true));
      passTime(MINUTE);
      await vi.waitFor(() => expect(content()).toBeNull());

      await mounted.update(spec([{}, { customScreen: true }], { after: "1m", customScreen: true }));
      await vi.waitFor(() =>
        expect(container.querySelectorAll("[data-default-screen]").length).toBe(1),
      );
      expect(container.querySelector('[data-custom="1"]')).not.toBeNull();
    });

    test("changing the account never shows the new account's content", async () => {
      const mounted = await startUnlocked([{}], { accountId: "a" });
      onContent.mockClear();
      await mounted.update(spec([{}], { accountId: "b" }));

      await vi.waitFor(() => expect(button("Set up")).toBeDefined());
      expect(onContent.mock.calls).toEqual([["destroyed", 0]]);
    });

    test("keepMounted does not carry one account's input to the next", async () => {
      const mounted = await startUnlocked([{ keepMounted: true }], { accountId: "a" });
      const input = content() as HTMLInputElement;
      input.value = "draft of a";
      await mounted.update(spec([{ keepMounted: true }], { accountId: "b" }));

      await vi.waitFor(() => expect(button("Set up")).toBeDefined());
      expect(content()).toBeNull();
      await click("Set up");
      await vi.waitFor(() => expect(visible()).toBe(true));
      expect(content()?.value).toBe("");
    });

    test("keepMounted does not keep input after a reset", async () => {
      await startUnlocked([{ keepMounted: true }]);
      getRuntime().engine.reset();

      await vi.waitFor(() => expect(button("Set up")).toBeDefined());
      expect(content()).toBeNull();
    });

    test("a reset and a new session in one step do not keep the last input", async () => {
      await startUnlocked([{ keepMounted: true }], {});
      const input = content() as HTMLInputElement;
      input.value = "draft";
      getRuntime().engine.reset();
      getRuntime().engine.markVerified();

      await vi.waitFor(() => expect(content()).not.toBe(input));
      await vi.waitFor(() => expect(visible()).toBe(true));
      expect(content()?.value).toBe("");
      expect(input.isConnected).toBe(false);
    });

    test("an open modal dialog in kept content does not block the lock screen", async () => {
      await startUnlocked([{ keepMounted: true }]);
      const dialog = document.createElement("dialog");
      content()?.parentElement?.append(dialog);
      dialog.showModal();
      lock();

      await vi.waitFor(() => expect(button("Unlock")).toBeDefined());
      button("Unlock")?.focus();
      expect(document.activeElement).toBe(button("Unlock"));
    });

    test("a lock from code outside the framework hides content", async () => {
      await startUnlocked([{}]);
      const outside = createLock();
      outside.lock();

      await vi.waitFor(() => expect(content()).toBeNull());
      await outside.unlock();
      await vi.waitFor(() => expect(visible()).toBe(true));
    });

    test("removing the config cancels its open custom dialog", async () => {
      const mounted = await startUnlocked([{}], { customConfirm: true });
      const result = mounted.confirm("Pay?");
      await vi.waitFor(() =>
        expect(document.querySelector("dialog [data-approve]")).not.toBeNull(),
      );
      await mounted.update(spec([{}]));

      expect(await result).toBe(false);
      expect(document.querySelector("dialog")).toBeNull();
    });

    test("a second config shows nothing until the first is gone, then takes over", async () => {
      const first = await startUnlocked([{}], { accountId: "a" });
      onContent.mockClear();
      const otherContainer = document.createElement("div");
      document.body.append(otherContainer);
      const second = await mount(otherContainer, spec([{}], { accountId: "b" }));
      expect(onContent).not.toHaveBeenCalled();

      await first.unmount();
      app = second;
      onContent.mockClear();
      await click("Set up", otherContainer);
      await vi.waitFor(() => expect(onContent).toHaveBeenCalledWith("created", 0));
      expect(localStorage.getItem("unlockkit:v1:b:credential")).not.toBeNull();
      otherContainer.remove();
    });

    test("a page that loads with another account's session shows nothing", async () => {
      const mounted = await startUnlocked([{}]);
      await mounted.unmount();
      onContent.mockClear();
      await start([{}], { accountId: "b" });

      await vi.waitFor(() => expect(button("Set up")).toBeDefined());
      expect(onContent).not.toHaveBeenCalled();
    });

    test.each([
      ["approve", true],
      ["cancel", false],
    ] as const)("confirm resolves after %s", async (behavior, expected) => {
      const mounted = await startUnlocked([{}]);
      fake.behavior = behavior;
      const result = mounted.confirm("Delete account?");
      await click("Confirm", document);

      expect(await result).toBe(expected);
      expect(document.querySelector("dialog")).toBeNull();
    });

    test.each([
      ["approve", true, []],
      ["cancel", false, ["cancelled"]],
    ] as const)(
      "verify asks at once, without a dialog, and answers after %s",
      async (behavior, expected, codes) => {
        const mounted = await startUnlocked([{}], {});
        lock();
        await vi.waitFor(() => expect(content()).toBeNull());
        fake.behavior = behavior;
        const get = vi.spyOn(navigator.credentials, "get");
        const failures: string[] = [];
        const result = mounted.verify({ onError: ({ code }) => failures.push(code) });

        // A prompt that opens later can lose the browser's permission from the click.
        expect(get).toHaveBeenCalledOnce();
        expect(document.querySelector("dialog")).toBeNull();
        expect(await result).toBe(expected);
        expect(failures).toEqual(codes);
        expect(content()).toBeNull();
      },
    );

    test("confirm resolves false on a device that cannot do it", async () => {
      const mounted = await start([{}]);
      await vi.waitFor(() => expect(button("Set up")).toBeDefined());
      await mounted.unmount();
      app = undefined;
      fake.behavior = "cancel";
      const result = getRuntime().confirm("Pay?");
      await click("Set up", document);

      expect(await result).toBe(false);
    });

    test("a custom confirm dialog works and is cleaned up", async () => {
      const mounted = await startUnlocked([{}], { customConfirm: true });
      const result = mounted.confirm("Pay?");
      const approve = () => document.querySelector<HTMLButtonElement>("dialog [data-approve]");
      await vi.waitFor(() => expect(approve()?.textContent).toBe("Pay?"));
      approve()?.click();

      expect(await result).toBe(true);
      expect(document.querySelector("dialog")).toBeNull();
    });

    test("the status function follows the lock", async () => {
      const mounted = await startUnlocked([{}]);
      await vi.waitFor(() => expect(mounted.status()).toBe("unlocked"));
      lock();
      await vi.waitFor(() => expect(mounted.status()).toBe("locked"));
    });

    test("unmounting removes every listener", async () => {
      const counts = new Map<string, number>();
      for (const target of [window, document]) {
        for (const [method, change] of [
          ["addEventListener", 1],
          ["removeEventListener", -1],
        ] as const) {
          const original = target[method].bind(target) as (...args: unknown[]) => void;
          vi.spyOn(target, method).mockImplementation((...args: unknown[]) => {
            const type = String(args[0]);
            if (["pageshow", "storage", "visibilitychange"].includes(type)) {
              counts.set(type, (counts.get(type) ?? 0) + change);
            }
            original(...args);
          });
        }
      }
      const mounted = await startUnlocked([{}, {}], {});
      expect([...counts.values()]).toEqual([1, 1, 1]);
      await mounted.unmount();
      app = undefined;

      expect([...counts.values()]).toEqual([0, 0, 0]);
      expect(container.querySelector(".uk-screen")).toBeNull();
    });
  });
}
