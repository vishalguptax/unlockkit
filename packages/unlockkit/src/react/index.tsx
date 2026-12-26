"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal, flushSync } from "react-dom";
import type { ConfirmOptions, ConfirmRequest } from "../core/confirm.ts";
import type { LockDetails, LockPolicy, LockStatus } from "../core/engine.ts";
import { claimConfig, getRuntime, type RuntimeConfig, releaseConfig } from "../ui/runtime.ts";
import { mountScreen, type Screen, type ScreenState } from "../ui/screen.ts";
import type { LockText } from "../ui/text.ts";

export type { ConfirmOptions, ConfirmRequest } from "../core/confirm.ts";
export type { Duration } from "../core/duration.ts";
export type { LockPolicy, LockStatus } from "../core/engine.ts";
export { UnlockError, type UnlockErrorCode } from "../core/errors.ts";
export type { ScreenState } from "../ui/screen.ts";
export type { LockText } from "../ui/text.ts";

type RenderScreen = (state: ScreenState) => ReactNode;

export interface LockProps extends LockPolicy {
  readonly children?: ReactNode;
  readonly keepMounted?: boolean | undefined;
  readonly page?: boolean | undefined;
  readonly screen?: RenderScreen | undefined;
}

export interface LockConfigProps extends RuntimeConfig {
  readonly children?: ReactNode;
  readonly screen?: RenderScreen | undefined;
  readonly confirmScreen?: ((request: ConfirmRequest) => ReactNode) | undefined;
}

export interface UseLockResult {
  readonly status: LockStatus;
  readonly isLocked: boolean;
  lock(): void;
  setup(): Promise<boolean>;
  unlock(): Promise<boolean>;
  reset(): void;
  /** Call only after your server confirmed a fresh login. */
  markVerified(): void;
}

interface Defaults {
  /** False until the surrounding config is applied. Until then, content for another account could show. */
  readonly ready: boolean;
  /** Whose records are used. Kept content must not outlive a change. */
  readonly records: string;
  readonly screen?: RenderScreen | undefined;
  readonly text?: Partial<LockText> | undefined;
}

const DefaultsContext = createContext<Defaults>({ ready: true, records: "" });
const NO_DETAILS: LockDetails = { error: null, attempts: 0, canRecover: false };
// React 18 warns about layout effects on the server, where they do nothing.
const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function useStatus({ after, maxAge, setup }: LockPolicy) {
  const { ready } = useContext(DefaultsContext);
  const policy = useMemo(() => ({ after, maxAge, setup }), [after, maxAge, setup]);
  const subscribe = useCallback(
    (listener: () => void) =>
      ready ? getRuntime().engine.subscribe(listener, policy) : () => undefined,
    [policy, ready],
  );
  const status = useSyncExternalStore<LockStatus>(
    subscribe,
    () => (ready ? getRuntime().engine.getStatus(policy) : "pending"),
    () => "pending",
  );
  const details = useSyncExternalStore(
    subscribe,
    () => (ready ? getRuntime().engine.getDetails() : NO_DETAILS),
    () => NO_DETAILS,
  );
  return { status, details };
}

function BuiltInScreen({ state, page }: { state: ScreenState; page: boolean }) {
  const { text } = useContext(DefaultsContext);
  const container = useRef<HTMLDivElement>(null);
  const screen = useRef<Screen | null>(null);

  useBrowserLayoutEffect(() => {
    if (!container.current) return;
    const mounted = mountScreen(container.current);
    screen.current = mounted;
    return () => {
      mounted.destroy();
      screen.current = null;
    };
  }, []);
  useBrowserLayoutEffect(() => screen.current?.update(state, { page, text }), [state, page, text]);

  return <div ref={container} />;
}

function LockScreen({
  status,
  details,
  page,
  render,
}: {
  status: LockStatus;
  details: LockDetails;
  page: boolean;
  render: RenderScreen | undefined;
}) {
  const state = useMemo(() => getRuntime().getScreenState(status, details), [status, details]);
  return render ? render(state) : <BuiltInScreen state={state} page={page} />;
}

function KeptContent({ locked, children }: { locked: boolean; children: ReactNode }) {
  const container = useRef<HTMLDivElement>(null);
  // Set here because React 18 and 19 expect different values for the `inert` prop.
  useBrowserLayoutEffect(() => {
    if (container.current) container.current.inert = locked;
  }, [locked]);
  return (
    <div ref={container} style={{ display: locked ? "none" : "contents" }}>
      {children}
    </div>
  );
}

/** Hides `children` until the user has unlocked. Children are not created while locked. */
export function Lock({
  children,
  after,
  maxAge,
  setup,
  keepMounted = false,
  page = false,
  screen,
}: LockProps): ReactNode {
  const { status, details } = useStatus({ after, maxAge, setup });
  const defaults = useContext(DefaultsContext);
  const { records } = defaults;
  const [keptFor, setKeptFor] = useState<string | null>(null);
  const locked = status !== "unlocked";
  // After an account change or a reset, the next user must not find the last one's input.
  const isStale = status === "setup" || keptFor !== records;
  const nextKeptFor = locked ? (isStale ? null : keptFor) : records;
  if (nextKeptFor !== keptFor) setKeptFor(nextKeptFor);

  const content = keepMounted
    ? nextKeptFor !== null && (
        <KeptContent key={records} locked={locked}>
          {children}
        </KeptContent>
      )
    : !locked && children;
  return (
    <>
      {content}
      {status === "pending" ? (
        <div aria-busy="true" />
      ) : (
        locked && (
          <LockScreen
            status={status}
            details={details}
            page={page}
            render={screen ?? defaults.screen}
          />
        )
      )}
    </>
  );
}

/** Defaults for every lock on the page. Use one, near the root. */
export function LockConfig({
  children,
  screen,
  confirmScreen,
  ...config
}: LockConfigProps): ReactNode {
  const [claimant] = useState(() => ({}));
  const [dialog, setDialog] = useState<{ container: HTMLElement; request: ConfirmRequest }>();
  const records = `${config.persist ?? "local"}:${config.accountId ?? "default"}`;
  const [applied, setApplied] = useState<string>();
  const active = useRef(false);
  const [, setTurn] = useState(0);

  useBrowserLayoutEffect(() => {
    active.current = claimConfig(claimant, () => {
      active.current = true;
      setTurn((turn) => turn + 1);
    });
    // Counts activity on pages without a lock, so locks elsewhere do not expire too early.
    const unsubscribe = getRuntime().engine.subscribe(() => undefined);
    return () => {
      unsubscribe();
      releaseConfig(claimant);
    };
  }, [claimant]);
  useBrowserLayoutEffect(() => {
    if (!active.current) return;
    getRuntime().configure(config);
    getRuntime().setDialogContent(
      confirmScreen &&
        ((container, request) => {
          flushSync(() => setDialog({ container, request }));
          return () => setDialog(undefined);
        }),
    );
    setApplied(records);
  });

  const { text } = config;
  const ready = applied === records;
  const defaults = useMemo(
    () => ({ ready, records, screen, text }),
    [ready, records, screen, text],
  );
  return (
    <DefaultsContext.Provider value={defaults}>
      {children}
      {dialog && confirmScreen && createPortal(confirmScreen(dialog.request), dialog.container)}
    </DefaultsContext.Provider>
  );
}

/** Status and actions for the page's lock, using the defaults of `LockConfig`. */
export function useLock(): UseLockResult {
  const { status } = useStatus({});
  return useMemo(
    () => ({
      status,
      isLocked: status !== "unlocked",
      lock: () => getRuntime().engine.lock(),
      setup: () => getRuntime().engine.setup(),
      unlock: () => getRuntime().engine.unlock(),
      reset: () => getRuntime().engine.reset(),
      markVerified: () => getRuntime().engine.markVerified(),
    }),
    [status],
  );
}

const confirm = (message: string, options?: ConfirmOptions): Promise<boolean> =>
  getRuntime().confirm(message, options);

/** Returns a function that asks the user to verify before an action. */
export function useConfirm(): typeof confirm {
  return confirm;
}
