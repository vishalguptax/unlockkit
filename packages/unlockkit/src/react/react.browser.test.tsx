import { lazy, type ReactNode, StrictMode, Suspense, useEffect, useLayoutEffect } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { type AppSpec, describeAdapter, type MountApp } from "../../test/adapter-behaviour.ts";
import type { LockStatus } from "../core/types.ts";
import { createFakeAuthenticator, type FakeAuthenticator } from "../testing/index.ts";
import { getRuntime } from "../ui/runtime.ts";
import { Lock, LockConfig, type UseLockResult, useConfirm, useLock } from "./index.ts";

function Content({ index, onContent }: { index: number; onContent: AppSpec["onContent"] }) {
  useEffect(() => {
    onContent("created", index);
    return () => onContent("destroyed", index);
  }, [index, onContent]);
  return <input data-content={index} />;
}

const mountReact =
  (strict: boolean): MountApp =>
  (container, initial) => {
    let status: LockStatus = "pending";
    let confirm: ReturnType<typeof useConfirm> = async () => false;
    let verify: UseLockResult["verify"] = async () => false;

    function Probe() {
      ({ status, verify } = useLock());
      confirm = useConfirm();
      return null;
    }

    function App({ config, locks, onContent }: AppSpec) {
      const content = (
        <>
          <Probe />
          {locks.map(({ customScreen, ...lock }, index) => (
            <Lock
              key={index}
              {...lock}
              {...(customScreen && {
                screen: ({ status, setup, unlock }) => (
                  <button
                    type="button"
                    data-custom={index}
                    onClick={status === "setup" ? setup : unlock}
                  >
                    {status}
                  </button>
                ),
              })}
            >
              <Content index={index} onContent={onContent} />
            </Lock>
          ))}
        </>
      );
      if (!config) return content;
      const { customScreen, customConfirm, ...options } = config;
      return (
        <LockConfig
          {...options}
          {...(customScreen && {
            screen: ({ status }) => (
              <button type="button" data-default-screen="">
                {status}
              </button>
            ),
          })}
          {...(customConfirm && {
            confirmScreen: ({ message, approve }) => (
              <button type="button" data-approve="" onClick={approve}>
                {message}
              </button>
            ),
          })}
        >
          {content}
        </LockConfig>
      );
    }

    const root = createRoot(container);
    const render = (spec: AppSpec) =>
      flushSync(() =>
        root.render(
          strict ? (
            <StrictMode>
              <App {...spec} />
            </StrictMode>
          ) : (
            <App {...spec} />
          ),
        ),
      );
    render(initial);
    return {
      update: render,
      unmount: () => root.unmount(),
      confirm: (message) => confirm(message),
      verify: (options) => verify(options),
      status: () => status,
    };
  };

describeAdapter("React", mountReact(false));
describeAdapter("React in StrictMode", mountReact(true));

describe("React only", () => {
  let fake: FakeAuthenticator;
  let container: HTMLElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    getRuntime().engine.reset();
    fake = createFakeAuthenticator();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });
  afterEach(() => {
    root.unmount();
    container.remove();
    fake.restore();
    vi.restoreAllMocks();
  });

  const never = new Promise<never>(() => undefined);
  const Lazy = lazy(() => never);
  const isVisible = () => container.querySelector("input")?.checkVisibility() ?? false;
  async function render(app: ReactNode) {
    flushSync(() => root.render(app));
    await getRuntime().engine.setup();
    await vi.waitFor(() => expect(isVisible()).toBe(true));
  }

  test("a screen that never loads does not keep content visible", async () => {
    await render(
      <Lock screen={() => <Lazy />}>
        <input />
      </Lock>,
    );
    getRuntime().engine.lock();

    await vi.waitFor(() => expect(container.querySelector("[aria-busy]")).not.toBeNull());
    expect(isVisible()).toBe(false);
  });

  test("a sibling that suspends does not keep content visible", async () => {
    const Sibling = () => useLock().isLocked && ready && <Lazy />;
    let ready = false;
    await render(
      <Suspense fallback={null}>
        <Sibling />
        <Lock>
          <input />
        </Lock>
      </Suspense>,
    );
    ready = true;
    getRuntime().engine.lock();

    expect(isVisible()).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(isVisible()).toBe(false);
  });

  test("a config that was hidden by Suspense never shows another account's content", async () => {
    const effect = vi.fn();
    const Secret = () => {
      useEffect(effect, []);
      return <input />;
    };
    const App = ({ suspended }: { suspended: boolean }) => (
      <Suspense fallback={null}>
        <LockConfig accountId="b">
          <Lock>
            <Secret />
          </Lock>
        </LockConfig>
        {suspended && <Lazy />}
      </Suspense>
    );
    // The account without a config has a session, and "b" does not.
    await getRuntime().engine.setup();
    flushSync(() => root.render(<App suspended={false} />));
    flushSync(() => root.render(<App suspended={true} />));
    flushSync(() => root.render(<App suspended={false} />));

    await vi.waitFor(() => expect(container.textContent).toContain("Set up"));
    expect(effect).not.toHaveBeenCalled();
  });

  test("a lock in a child's layout effect reaches the config's account", async () => {
    const SignOut = () => {
      const { lock } = useLock();
      useLayoutEffect(lock, [lock]);
      return null;
    };
    const App = ({ signOut }: { signOut: boolean }) => (
      <LockConfig key={String(signOut)} accountId="b">
        {signOut && <SignOut />}
        <Lock>
          <input />
        </Lock>
      </LockConfig>
    );
    await render(<App signOut={false} />);
    flushSync(() => root.render(<App signOut={true} />));

    await vi.waitFor(() => expect(container.textContent).toContain("Unlock"));
    expect(isVisible()).toBe(false);
  });
});
