import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  type App,
  createApp,
  createSSRApp,
  defineComponent,
  h,
  isReactive,
  isRef,
  KeepAlive,
  nextTick,
  onMounted,
  onUnmounted,
  Suspense,
  shallowRef,
  type VNodeChild,
} from "vue";
import { renderToString } from "vue/server-renderer";
import { type AppSpec, describeAdapter, type MountApp } from "../../test/adapter-behaviour.ts";
import type { LockPolicy, LockStatus } from "../core/types.ts";
import { createFakeAuthenticator, type FakeAuthenticator } from "../testing/index.ts";
import { getRuntime } from "../ui/runtime.ts";
import {
  type ConfirmRequest,
  Lock,
  LockConfig,
  type ScreenState,
  type UseLockResult,
  useConfirm,
  useLock,
} from "./index.ts";

const Content = defineComponent({
  props: { index: { type: Number, required: true }, onContent: { type: Function, required: true } },
  setup({ index, onContent }) {
    onMounted(() => onContent("created", index));
    onUnmounted(() => onContent("destroyed", index));
    return () => h("input", { "data-content": index });
  },
});

const mountVue: MountApp = (container, initial) => {
  const spec = shallowRef(initial);
  let status: () => LockStatus = () => "pending";
  let confirm: ReturnType<typeof useConfirm> = async () => false;
  let verify: UseLockResult["verify"] = async () => false;

  const Probe = defineComponent(() => {
    const lock = useLock();
    status = () => lock.status.value;
    confirm = useConfirm();
    verify = lock.verify;
    return () => null;
  });

  const renderContent = ({ locks, onContent }: AppSpec) => [
    h(Probe),
    locks.map(({ customScreen, ...lock }, index) =>
      h(
        Lock,
        { key: index, ...lock },
        {
          default: () => h(Content, { index, onContent }),
          ...(customScreen && {
            screen: ({ status, setup, unlock }: ScreenState) =>
              h(
                "button",
                { "data-custom": index, onClick: status === "setup" ? setup : unlock },
                status,
              ),
          }),
        },
      ),
    ),
  ];

  const app = createApp(() => {
    const { config } = spec.value;
    if (!config) return renderContent(spec.value);
    const { customScreen, customConfirm, ...options } = config;
    return h(LockConfig, options, {
      default: () => renderContent(spec.value),
      ...(customScreen && {
        screen: ({ status }: ScreenState) => h("button", { "data-default-screen": "" }, status),
      }),
      ...(customConfirm && {
        confirmScreen: ({ message, approve }: ConfirmRequest) =>
          h("button", { "data-approve": "", onClick: approve }, message),
      }),
    });
  });
  // The shared tests fail on console errors, and Vue reports most mistakes as warnings.
  app.config.warnHandler = (message, _, trace) => console.error(message, trace);
  app.mount(container);

  return {
    update(next) {
      spec.value = next;
      return nextTick();
    },
    unmount: () => app.unmount(),
    confirm: (message) => confirm(message),
    verify: (options) => verify(options),
    status: () => status(),
  };
};

describeAdapter("Vue", mountVue);

describe("Vue only", () => {
  let fake: FakeAuthenticator;
  let container: HTMLElement;
  let app: App | undefined;

  beforeEach(() => {
    localStorage.clear();
    getRuntime().engine.reset();
    fake = createFakeAuthenticator();
    container = document.createElement("div");
    document.body.append(container);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    app?.unmount();
    app = undefined;
    container.remove();
    fake.restore();
    vi.restoreAllMocks();
  });

  const secret = () => h("p", "secret");
  function mount(render: () => VNodeChild): unknown[] {
    const errors: unknown[] = [];
    app = createApp({ render });
    app.config.errorHandler = (error) => errors.push(error);
    app.mount(container);
    return errors;
  }

  test("a page cached by KeepAlive hands the lock to the next page and gets it back", async () => {
    const current = shallowRef("a");
    const page = (accountId: string) =>
      defineComponent({
        name: accountId,
        render: () =>
          h(LockConfig, { accountId }, { default: () => h(Lock, null, { default: secret }) }),
      });
    const pages: Record<string, ReturnType<typeof page>> = { a: page("a"), b: page("b") };
    mount(() => h(KeepAlive, null, { default: () => h(pages[current.value] ?? "p") }));
    await getRuntime().engine.setup();
    await vi.waitFor(() => expect(container.textContent).toBe("secret"));

    current.value = "b";
    await vi.waitFor(() => expect(container.textContent).toContain("Set up"));
    current.value = "a";
    await vi.waitFor(() => expect(container.textContent).toBe("secret"));
  });

  test("an error in another component does not keep content visible", async () => {
    const Broken = defineComponent(() => {
      const { isLocked } = useLock();
      let wasOpen = false;
      return () => {
        wasOpen ||= !isLocked.value;
        if (wasOpen && isLocked.value) throw new Error("broken");
        return null;
      };
    });
    mount(() => [h(Broken), h(Lock, null, { default: secret })]);
    await getRuntime().engine.setup();
    await vi.waitFor(() => expect(container.querySelector("p")?.checkVisibility()).toBe(true));
    getRuntime().engine.lock();

    expect(container.querySelector("p")?.checkVisibility()).toBe(false);
  });

  test("a config that turns invalid hides content instead of keeping old settings", async () => {
    const accountId = shallowRef("a");
    const after = shallowRef<LockPolicy["after"]>("5m");
    const errors = mount(() =>
      h(
        LockConfig,
        { accountId: accountId.value, after: after.value },
        { default: () => h(Lock, null, { default: secret }) },
      ),
    );
    await getRuntime().engine.setup();
    await vi.waitFor(() => expect(container.textContent).toBe("secret"));

    accountId.value = "b";
    after.value = "1s";
    await nextTick();
    expect(errors).toHaveLength(1);
    expect(container.textContent).not.toContain("secret");

    accountId.value = "a";
    after.value = "5m";
    await vi.waitFor(() => expect(container.textContent).toBe("secret"));
  });

  test("a lock whose duration turns invalid hides its content", async () => {
    const after = shallowRef<LockPolicy["after"]>("5m");
    const errors = mount(() => h(Lock, { after: after.value }, { default: secret }));
    await getRuntime().engine.setup();
    await vi.waitFor(() => expect(container.textContent).toBe("secret"));

    after.value = "1s";
    await nextTick();
    expect(errors).toHaveLength(1);
    expect(container.textContent).not.toContain("secret");
  });

  test("a page that Suspense discards gives up its config", async () => {
    const page = shallowRef("first");
    const Never = defineComponent({ setup: () => new Promise<() => null>(() => undefined) });
    const text = { setup: "Second" };
    mount(() =>
      h(Suspense, null, {
        default: () =>
          page.value === "first"
            ? h("div", { key: 1 }, [h(LockConfig, null, { default: () => h(Never) })])
            : h("div", { key: 2 }, [h(LockConfig, { text }, { default: () => h(Lock) })]),
      }),
    );
    page.value = "second";

    await vi.waitFor(() => expect(container.textContent).toContain("Second"));
    expect(console.warn).not.toHaveBeenCalledWith(expect.stringContaining("Only one"));
  });

  test("locks follow a default screen that is added later", async () => {
    const custom = shallowRef(false);
    // Compiled templates mark slots as stable, so the lock does not render with its parent.
    const lock = () => h(Lock, null, { default: secret, $stable: true });
    mount(() =>
      h(LockConfig, null, {
        default: lock,
        ...(custom.value && { screen: ({ status }: ScreenState) => `custom ${status}` }),
      }),
    );
    await vi.waitFor(() => expect(container.querySelector(".uk-screen")).not.toBeNull());

    custom.value = true;
    await vi.waitFor(() => expect(container.textContent).toBe("custom setup"));
  });

  test("a custom confirm dialog gets focus, and closes when its config is removed", async () => {
    const shown = shallowRef(true);
    mount(() =>
      shown.value
        ? h(LockConfig, null, { confirmScreen: () => h("button", { id: "approve" }, "Yes") })
        : null,
    );
    const result = getRuntime().confirm("Pay?");
    await vi.waitFor(() => expect(document.activeElement?.id).toBe("approve"));

    shown.value = false;
    expect(await result).toBe(false);
    expect(document.querySelector("dialog")).toBeNull();
  });

  test.each(["required", "optional"] as const)("hydrates cleanly with %s setup", async (setup) => {
    const render = () =>
      h(
        LockConfig,
        { setup, onRecover: () => undefined },
        { default: () => h(Lock, null, { default: secret }) },
      );
    container.innerHTML = await renderToString(createSSRApp({ render }));
    const placeholder = container.querySelector("[aria-busy]");
    expect(placeholder).not.toBeNull();
    const error = vi.spyOn(console, "error");

    app = createSSRApp({ render });
    app.mount(container);
    await vi.waitFor(() => expect(placeholder?.isConnected).toBe(false));
    expect(console.warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  test("the composable returns a plain object of refs", () => {
    let result: ReturnType<typeof useLock> | undefined;
    const Probe = defineComponent(() => {
      result = useLock();
      return () => null;
    });
    mount(() => h(Probe));

    expect(isReactive(result)).toBe(false);
    expect(isRef(result?.status) && isRef(result?.isLocked)).toBe(true);
  });
});
