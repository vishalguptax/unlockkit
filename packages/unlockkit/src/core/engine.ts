import { createAuthenticator } from "./authenticator.ts";
import { type Duration, parseDuration } from "./duration.ts";
import { UnlockError } from "./errors.ts";
import { createStore, type Store } from "./store.ts";
import { isVerified, nextExpiry, onActivity, type Policy } from "./timing.ts";

export type LockStatus = "pending" | "setup" | "locked" | "verifying" | "unlocked" | "unsupported";

interface LockPolicy {
  readonly after?: Duration | false | undefined;
  readonly maxAge?: Duration | false | undefined;
  readonly setup?: "required" | "optional" | undefined;
}

export interface EngineConfig extends LockPolicy {
  readonly appName?: string | undefined;
  readonly accountId?: string | undefined;
  readonly rpId?: string | undefined;
  readonly lockOnHide?: boolean | undefined;
  readonly persist?: "local" | "memory" | undefined;
  readonly onRecover?: (() => void | Promise<void>) | undefined;
  readonly onLock?: (() => void) | undefined;
  readonly onUnlock?: (() => void) | undefined;
  readonly onError?: ((error: UnlockError) => void) | undefined;
}

export interface LockDetails {
  readonly error: UnlockError | null;
  readonly attempts: number;
  readonly canRecover: boolean;
}

export interface Engine {
  getStatus(policy?: LockPolicy): LockStatus;
  /** The same object until something in it changes. */
  getDetails(): LockDetails;
  /** Calls `listener` when the status for `policy` or the details change. */
  subscribe(listener: () => void, policy?: LockPolicy): () => void;
  configure(config: EngineConfig): void;
  setup(): Promise<boolean>;
  unlock(): Promise<boolean>;
  /** Verifies the user for one action, without unlocking content. */
  verifyAction(signal?: AbortSignal): Promise<boolean>;
  wasVerifiedWithin(ms: number): boolean;
  hasCredential(): boolean;
  checkSupport(): Promise<UnlockError | null>;
  /** Starts a session without the device, after the app's server confirmed a fresh login. */
  markVerified(): void;
  lock(): void;
  reset(): void;
  recover(): Promise<void>;
  destroy(): void;
}

interface Subscriber {
  readonly listener: () => void;
  readonly policy: LockPolicy;
  status: LockStatus;
  details: LockDetails;
}

const DEFAULT_AFTER = "5m";
const ACTIVITY_INTERVAL_MS = 1_000;
const ATTEMPTS_BEFORE_RECOVERY = 2;
/** Browsers run a timer with a longer delay immediately. */
const LONGEST_TIMER_MS = 2 ** 31 - 1;
const ACTIVITY_EVENTS = [
  "pointerdown",
  "pointermove",
  "keydown",
  "wheel",
  "touchstart",
  "scroll",
] as const;
const PASSIVE_CAPTURE = { capture: true, passive: true } as const;

export function createEngine(window: Window & typeof globalThis, initial: EngineConfig): Engine {
  const { document } = window;
  const authenticator = createAuthenticator(window);
  const subscribers = new Set<Subscriber>();

  let config = initial;
  let store = openStore();
  /** `undefined` until the browser has answered. */
  let supportError: UnlockError | null | undefined;
  let details: LockDetails = { error: null, attempts: 0, canRecover: false };
  let prompts = new AbortController();
  let openPrompts = 0;
  let confirmedAt: number | null = null;
  let timer: number | undefined;
  let defaultStatus: LockStatus = "pending";

  toPolicy({});

  function openStore(): Store {
    return createStore({
      storage: () => window.localStorage,
      accountId: config.accountId ?? "default",
      persist: config.persist ?? "local",
      onFailure: (cause) => {
        const error = new UnlockError("storage", "Storage is blocked or full.", { cause });
        // Storage is first read while a component renders, which is no place to call the app.
        queueMicrotask(() => config.onError?.(error));
      },
    });
  }

  function toPolicy(policy: LockPolicy): Policy {
    const after = policy.after ?? config.after ?? DEFAULT_AFTER;
    const maxAge = policy.maxAge ?? config.maxAge ?? false;
    return {
      after: after === false ? false : parseDuration(after, "after"),
      maxAge: maxAge === false ? false : parseDuration(maxAge, "maxAge"),
    };
  }

  function isSessionValid(limits: Policy): boolean {
    const activity = store.readActivity();
    return (
      activity !== null && isVerified(store.readSession(), activity, limits, window.Date.now())
    );
  }

  function getStatus(policy: LockPolicy = {}): LockStatus {
    // Parsed first, so an invalid duration throws in every state.
    const limits = toPolicy(policy);
    if (isSessionValid(limits)) return "unlocked";
    if (store.readCredential() !== null) return openPrompts > 0 ? "verifying" : "locked";
    if ((policy.setup ?? config.setup) === "optional") return "unlocked";
    if (openPrompts > 0) return "verifying";
    if (supportError === undefined) return "pending";
    return supportError ? "unsupported" : "setup";
  }

  function hasCredential(): boolean {
    const credential = store.readCredential();
    return credential !== null && credential !== "malformed";
  }

  function setDetails(error: UnlockError | null, attempts: number): void {
    const canRecover =
      attempts >= ATTEMPTS_BEFORE_RECOVERY ||
      Boolean(supportError) ||
      store.readCredential() === "malformed";
    const same =
      details.error === error && details.attempts === attempts && details.canRecover === canRecover;
    if (!same) details = { error, attempts, canRecover };
  }

  /** A session from the future means the clock moved back. End it, or it would reopen later. */
  function endImpossibleSession(): void {
    const { verifiedAt } = store.readSession();
    if (verifiedAt === null) return;
    const latest = Math.max(verifiedAt, store.readActivity()?.lastActivityAt ?? Infinity);
    if (window.Date.now() < latest) store.writeSession({ verifiedAt: null });
  }

  function schedule(): void {
    window.clearTimeout(timer);
    timer = undefined;
    const activity = store.readActivity();
    if (activity === null) return;
    const now = window.Date.now();
    let delay = Infinity;
    for (const { policy, status } of subscribers) {
      if (status !== "unlocked") continue;
      const expiry = nextExpiry(store.readSession(), activity, toPolicy(policy));
      if (expiry !== null) delay = Math.min(delay, expiry - now);
    }
    if (delay !== Infinity) {
      timer = window.setTimeout(refresh, Math.min(Math.max(delay, 0), LONGEST_TIMER_MS));
    }
  }

  function refresh(): void {
    if (subscribers.size === 0) return;
    endImpossibleSession();
    setDetails(details.error, details.attempts);

    const changed: Subscriber[] = [];
    for (const subscriber of subscribers) {
      const status = getStatus(subscriber.policy);
      if (status === subscriber.status && details === subscriber.details) continue;
      subscriber.status = status;
      subscriber.details = details;
      changed.push(subscriber);
    }
    schedule();

    const previous = defaultStatus;
    defaultStatus = getStatus();
    for (const { listener } of changed) listener();
    if (previous === "unlocked" && defaultStatus !== "unlocked") config.onLock?.();
    if (previous !== "unlocked" && previous !== "pending" && defaultStatus === "unlocked") {
      config.onUnlock?.();
    }
  }

  function handleActivity(): void {
    const activity = store.readActivity();
    if (activity === null || store.readSession().verifiedAt === null) return;
    const now = window.Date.now();
    const sinceLast = now - activity.lastActivityAt;
    if (sinceLast >= 0 && sinceLast < ACTIVITY_INTERVAL_MS) return;
    // The gap that just ended is part of the new record, so a lock that expired stays locked.
    store.writeActivity(onActivity(activity, now));
    refresh();
  }

  function handleVisibility(): void {
    if (document.visibilityState === "hidden" && config.lockOnHide && openPrompts === 0) lock();
    else refresh();
  }

  function handleStorage(event: StorageEvent): void {
    if (store.isRecordKey(event.key)) refresh();
  }

  function setListening(method: "addEventListener" | "removeEventListener"): void {
    for (const name of ACTIVITY_EVENTS) window[method](name, handleActivity, PASSIVE_CAPTURE);
    window[method]("focus", refresh);
    window[method]("pageshow", refresh);
    window[method]("storage", handleStorage as EventListener);
    document[method]("visibilitychange", handleVisibility);
  }

  function stopListening(): void {
    setListening("removeEventListener");
    window.clearTimeout(timer);
    timer = undefined;
  }

  async function checkSupport(): Promise<UnlockError | null> {
    if (supportError === undefined) {
      supportError = await authenticator.checkSupport();
      if (supportError) setDetails(supportError, details.attempts);
      refresh();
    }
    return supportError;
  }

  function startSession(): void {
    const now = window.Date.now();
    store.writeActivity({ lastActivityAt: now, maxIdleGap: 0 });
    store.writeSession({ verifiedAt: now });
  }

  function stopPrompts(): void {
    prompts.abort();
    prompts = new AbortController();
    confirmedAt = null;
  }

  /** Calls `open` synchronously, because browsers can drop a click's permission after a delay. */
  async function runPrompt(open: () => Promise<void>, countAttempt: boolean): Promise<boolean> {
    const { signal } = prompts;
    const result = open();
    openPrompts += 1;
    refresh();
    try {
      await result;
      openPrompts -= 1;
      setDetails(null, 0);
      refresh();
      return true;
    } catch (cause) {
      openPrompts -= 1;
      const error =
        cause instanceof UnlockError
          ? cause
          : new UnlockError("unknown", "Unlocking failed.", { cause });
      if (!signal.aborted) {
        const counts = countAttempt && error.code !== "aborted";
        if (countAttempt) setDetails(error, details.attempts + (counts ? 1 : 0));
        config.onError?.(error);
      }
      refresh();
      return false;
    }
  }

  async function createCredential(signal: AbortSignal): Promise<void> {
    if (supportError) throw supportError;
    const rpId = config.rpId ?? window.location.hostname;
    const appName = config.appName || document.title || window.location.hostname;
    const id = await authenticator.create({ rpId, appName, signal });
    store.writeCredential({ id, rpId, createdAt: window.Date.now() });
    startSession();
  }

  async function verifyCredential(signal: AbortSignal, onVerified: () => void): Promise<void> {
    const credential = store.readCredential();
    if (credential === null || credential === "malformed") {
      throw new UnlockError("unknown", "There is no usable setup to verify against.");
    }
    await authenticator.verify({ rpId: credential.rpId, credentialId: credential.id, signal });
    onVerified();
  }

  const unlock = () => runPrompt(() => verifyCredential(prompts.signal, startSession), true);

  function setup(): Promise<boolean> {
    // Replacing a credential would let setup stand in for unlock.
    if (store.readCredential() !== null) return unlock();
    return runPrompt(() => createCredential(prompts.signal), true);
  }

  async function verifyAction(signal?: AbortSignal): Promise<boolean> {
    const controller = new AbortController();
    const abort = () => controller.abort();
    const sources = signal ? [signal, prompts.signal] : [prompts.signal];
    for (const source of sources) source.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) abort();
    try {
      return await runPrompt(
        () =>
          store.readCredential() === null
            ? createCredential(controller.signal)
            : verifyCredential(controller.signal, () => {
                confirmedAt = window.Date.now();
              }),
        false,
      );
    } finally {
      for (const source of sources) source.removeEventListener("abort", abort);
    }
  }

  function wasVerifiedWithin(ms: number): boolean {
    const unlockedAt = isSessionValid(toPolicy({})) ? store.readSession().verifiedAt : null;
    const latest = Math.max(unlockedAt ?? 0, confirmedAt ?? 0);
    const elapsed = window.Date.now() - latest;
    return latest > 0 && elapsed >= 0 && elapsed < ms;
  }

  function lock(): void {
    confirmedAt = null;
    store.writeSession({ verifiedAt: null });
    refresh();
  }

  function markVerified(): void {
    stopPrompts();
    startSession();
    setDetails(supportError ?? null, 0);
    refresh();
  }

  function reset(): void {
    stopPrompts();
    const credential = store.readCredential();
    if (credential !== null && credential !== "malformed") {
      authenticator.forget({ rpId: credential.rpId, credentialId: credential.id });
    }
    store.clear();
    setDetails(supportError ?? null, 0);
    refresh();
  }

  return {
    getStatus,
    getDetails: () => details,
    subscribe(listener, policy = {}) {
      const subscriber: Subscriber = { listener, policy, status: getStatus(policy), details };
      if (subscribers.size === 0) {
        setListening("addEventListener");
        defaultStatus = getStatus();
      }
      subscribers.add(subscriber);
      setDetails(details.error, details.attempts);
      subscriber.details = details;
      schedule();
      void checkSupport();
      return () => {
        if (!subscribers.delete(subscriber)) return;
        if (subscribers.size === 0) stopListening();
        else schedule();
      };
    },
    configure(next) {
      const previous = config;
      config = next;
      toPolicy({});
      const sameRecords =
        previous.accountId === next.accountId && previous.persist === next.persist;
      if (!sameRecords) {
        stopPrompts();
        store = openStore();
        setDetails(supportError ?? null, 0);
      }
      refresh();
    },
    setup,
    unlock,
    verifyAction,
    wasVerifiedWithin,
    hasCredential,
    checkSupport,
    markVerified,
    lock,
    reset,
    async recover() {
      try {
        await config.onRecover?.();
      } catch (cause) {
        config.onError?.(new UnlockError("unknown", "Recovery failed.", { cause }));
      }
    },
    destroy() {
      stopPrompts();
      subscribers.clear();
      stopListening();
    },
  };
}
