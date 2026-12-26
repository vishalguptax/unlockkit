import { createAuthenticator } from "./authenticator.ts";
import { type Duration, parseDuration } from "./duration.ts";
import { UnlockError } from "./errors.ts";
import { createStore, type Store } from "./store.ts";
import { isVerified, nextExpiry, onActivity, type Policy } from "./timing.ts";

export type LockStatus = "pending" | "setup" | "locked" | "verifying" | "unlocked" | "unsupported";

export interface LockPolicy {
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
  getSetupState(): SetupState;
  /** Aborts when open and waiting confirmations no longer apply, such as after an account change. */
  getPromptSignal(): AbortSignal;
  checkSupport(): Promise<UnlockError | null>;
  /** Starts a session without the device, after the app's server confirmed a fresh login. */
  markVerified(): void;
  lock(): void;
  reset(): void;
  recover(): Promise<void>;
  destroy(): void;
}

type SetupState = "none" | "ready" | "damaged";

interface Subscriber {
  readonly listener: () => void;
  readonly policy: LockPolicy;
  status: LockStatus;
  details: LockDetails;
}

const DEFAULT_AFTER = "5m";
const ACTIVITY_INTERVAL_MS = 1_000;
const ATTEMPTS_BEFORE_RECOVERY = 2;
/** Some platforms end a prompt just before they show the page again. */
const HIDDEN_GRACE_MS = 1_000;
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
  let hiddenTimer: number | undefined;
  /** When a prompt ended while the tab was hidden. */
  let hiddenSince: number | null = null;
  let listening = false;
  let destroyed = false;

  let defaultStatus = getStatus();
  updateListening();

  function openStore(): Store {
    return createStore({
      storage: () => window.localStorage,
      accountId: config.accountId ?? "default",
      persist: config.persist ?? "local",
      onFailure: (cause) => {
        const error = new UnlockError("storage", "Storage is blocked or full.", { cause });
        // Storage is first read while a component renders, which is no place to call the app.
        queueMicrotask(() => reportToApp(error));
      },
    });
  }

  /** An error in the app's code must not stop other locks, so it goes to the page's error handler. */
  function callApp(callback: (() => void) | undefined): void {
    try {
      callback?.();
    } catch (cause) {
      window.reportError(cause);
    }
  }

  function reportToApp(error: UnlockError): void {
    callApp(() => config.onError?.(error));
  }

  function toPolicy(policy: LockPolicy, defaults: LockPolicy = config): Policy {
    const after = policy.after ?? defaults.after ?? DEFAULT_AFTER;
    const maxAge = policy.maxAge ?? defaults.maxAge ?? false;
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

  function getSetupState(): SetupState {
    const credential = store.readCredential();
    if (credential === null) return "none";
    return credential === "malformed" ? "damaged" : "ready";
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
    for (const { policy } of subscribers) {
      const limits = toPolicy(policy);
      if (!isSessionValid(limits)) continue;
      const expiry = nextExpiry(store.readSession(), activity, limits);
      if (expiry !== null) delay = Math.min(delay, expiry - now);
    }
    if (delay !== Infinity) {
      timer = window.setTimeout(refresh, Math.min(delay, LONGEST_TIMER_MS));
    }
  }

  function refresh(): void {
    if (destroyed) return;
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
    const wasLocked = previous === "unlocked" && defaultStatus !== "unlocked";
    if (wasLocked) confirmedAt = null;
    for (const { listener } of changed) callApp(listener);
    if (wasLocked) callApp(config.onLock);
    if (previous !== "unlocked" && previous !== "pending" && defaultStatus === "unlocked") {
      callApp(config.onUnlock);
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
    const hidden = document.visibilityState === "hidden";
    if (hidden && config.lockOnHide && openPrompts === 0) {
      lock();
      return;
    }
    if (!hidden) {
      lockIfLeftHidden();
      hiddenSince = null;
    }
    refresh();
  }

  function lockIfLeftHidden(): void {
    if (hiddenSince === null || window.Date.now() - hiddenSince < HIDDEN_GRACE_MS) return;
    hiddenSince = null;
    if (config.lockOnHide && openPrompts === 0) lock();
  }

  /** Hiding the tab is ignored during a prompt, so look again once the last prompt has ended. */
  function handlePromptsEnded(): void {
    if (!config.lockOnHide || openPrompts > 0 || document.visibilityState !== "hidden") return;
    hiddenSince = window.Date.now();
    window.clearTimeout(hiddenTimer);
    hiddenTimer = window.setTimeout(lockIfLeftHidden, HIDDEN_GRACE_MS);
  }

  function handleStorage(event: StorageEvent): void {
    if (!store.receiveChange(event.key)) return;
    if (store.readSession().verifiedAt === null) confirmedAt = null;
    refresh();
  }

  function setListening(method: "addEventListener" | "removeEventListener"): void {
    for (const name of ACTIVITY_EVENTS) window[method](name, handleActivity, PASSIVE_CAPTURE);
    window[method]("focus", refresh);
    window[method]("pageshow", refresh);
    window[method]("storage", handleStorage as EventListener);
    document[method]("visibilitychange", handleVisibility);
  }

  /** `lockOnHide` needs events even on pages that show no lock. */
  function updateListening(): void {
    const needed = !destroyed && (subscribers.size > 0 || Boolean(config.lockOnHide));
    if (needed !== listening) {
      listening = needed;
      setListening(needed ? "addEventListener" : "removeEventListener");
    }
    schedule();
  }

  async function checkSupport(): Promise<UnlockError | null> {
    // An error with a cause means the check itself broke, so it is worth another try.
    if (supportError === undefined || supportError?.cause) {
      supportError = await authenticator.checkSupport();
      if (supportError) setDetails(supportError, details.attempts);
      refresh();
    }
    return supportError;
  }

  function startSession(target = store): void {
    const now = window.Date.now();
    target.writeActivity({ lastActivityAt: now, maxIdleGap: 0 });
    target.writeSession({ verifiedAt: now });
  }

  function stopPrompts(): void {
    prompts.abort();
    prompts = new AbortController();
    confirmedAt = null;
  }

  /** Calls `open` synchronously, because browsers can drop a click's permission after a delay. */
  async function runPrompt(open: () => Promise<void>, countAttempt: boolean): Promise<boolean> {
    const { signal } = prompts;
    const result = open().then(
      () => null,
      (cause: unknown) =>
        cause instanceof UnlockError
          ? cause
          : new UnlockError("unknown", "Unlocking failed.", { cause }),
    );
    openPrompts += 1;
    refresh();
    const failure = await result;
    openPrompts -= 1;
    handlePromptsEnded();

    // A prompt stopped by a lock, a reset or an account change says nothing about the user.
    if (failure && signal.aborted) {
      refresh();
      return false;
    }
    if (!failure) setDetails(null, 0);
    else if (countAttempt) {
      setDetails(failure, details.attempts + (failure.code === "aborted" ? 0 : 1));
    }
    refresh();
    if (failure) reportToApp(failure);
    return !failure;
  }

  async function createCredential(signal: AbortSignal): Promise<void> {
    if (supportError) throw supportError;
    const target = store;
    const rpId = config.rpId ?? window.location.hostname;
    const appName = config.appName || document.title || window.location.hostname;
    const id = await authenticator.create({ rpId, appName, signal });
    signal.throwIfAborted();
    target.writeCredential({ id, rpId, createdAt: window.Date.now() });
    startSession(target);
  }

  async function verifyCredential(signal: AbortSignal, onVerified: () => void): Promise<void> {
    const credential = store.readCredential();
    if (credential === null || credential === "malformed") {
      throw new UnlockError("unknown", "There is no usable setup to verify against.");
    }
    await authenticator.verify({ rpId: credential.rpId, credentialId: credential.id, signal });
    signal.throwIfAborted();
    onVerified();
  }

  function unlock(): Promise<boolean> {
    const target = store;
    return runPrompt(() => verifyCredential(prompts.signal, () => startSession(target)), true);
  }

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
    stopPrompts();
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
      subscribers.add(subscriber);
      setDetails(details.error, details.attempts);
      subscriber.details = details;
      updateListening();
      void checkSupport();
      return () => {
        if (subscribers.delete(subscriber)) updateListening();
      };
    },
    configure(next) {
      // Throws before anything changes, so a mistake cannot leave half of the new settings active.
      toPolicy({}, next);
      const previous = config;
      config = next;
      const sameRecords =
        previous.accountId === next.accountId && previous.persist === next.persist;
      if (!sameRecords) {
        stopPrompts();
        store = openStore();
        setDetails(supportError ?? null, 0);
      }
      updateListening();
      refresh();
    },
    setup,
    unlock,
    verifyAction,
    wasVerifiedWithin,
    getSetupState,
    getPromptSignal: () => prompts.signal,
    checkSupport,
    markVerified,
    lock,
    reset,
    async recover() {
      try {
        await config.onRecover?.();
      } catch (cause) {
        const error = new UnlockError("unknown", "Recovery failed.", { cause });
        setDetails(error, details.attempts);
        refresh();
        reportToApp(error);
      }
    },
    destroy() {
      destroyed = true;
      stopPrompts();
      subscribers.clear();
      window.clearTimeout(hiddenTimer);
      updateListening();
    },
  };
}
