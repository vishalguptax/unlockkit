import { computed, effect, inject, NgZone, type Signal, signal, untracked } from "@angular/core";
import type { ConfirmOptions, LockPolicy, LockStatus, VerifyOptions } from "unlockkit";
import { getRuntime, type LockDetails } from "unlockkit/internal";
import { DEFAULTS, injectIsBrowser } from "./config.ts";

export interface InjectLockResult {
  readonly status: Signal<LockStatus>;
  readonly isLocked: Signal<boolean>;
  lock(): void;
  setup(): Promise<boolean>;
  unlock(): Promise<boolean>;
  reset(): void;
  /** Call only after your server confirmed a fresh login. */
  markVerified(): void;
  /** Asks the device without a dialog. Call it directly from a click. */
  verify(options?: VerifyOptions): Promise<boolean>;
}

const NO_DETAILS: LockDetails = { error: null, attempts: 0, canRecover: false };

export function trackLock(
  policy: () => LockPolicy,
  onChange?: () => void,
): { status: Signal<LockStatus>; details: Signal<LockDetails>; generation: Signal<number> } {
  const { ready } = inject(DEFAULTS);
  const zone = inject(NgZone);
  const isBrowser = injectIsBrowser();
  const changes = signal(0);
  const notify = () => changes.update((count) => count + 1);
  const isReady = () => isBrowser && ready();

  if (isBrowser) {
    const subscribe = (current: LockPolicy) =>
      zone.runOutsideAngular(() =>
        getRuntime().engine.subscribe(() => {
          notify();
          onChange?.();
        }, current),
      );
    effect((onCleanup) => {
      const current = policy();
      if (!ready()) return;
      try {
        onCleanup(untracked(() => subscribe(current)));
      } catch {
        // An invalid duration. `status` throws the same error, and its reader handles it.
        return;
      }
      // The status may have changed after it was read and before this subscription.
      notify();
    });
  }
  return {
    status: computed(() => {
      changes();
      return isReady() ? getRuntime().engine.getStatus(policy()) : "pending";
    }),
    details: computed(() => {
      changes();
      return isReady() ? getRuntime().engine.getDetails() : NO_DETAILS;
    }),
    generation: computed(() => {
      changes();
      return isBrowser ? getRuntime().engine.getGeneration() : 0;
    }),
  };
}

/** Status and actions for the page's lock, using the defaults of `provideLock`. */
export function injectLock(): InjectLockResult {
  const { apply, actions } = inject(DEFAULTS);
  const { status } = trackLock(() => ({}));
  const current = () => {
    apply();
    return actions;
  };
  return {
    status,
    isLocked: computed(() => status() !== "unlocked"),
    lock: () => current().lock(),
    setup: () => current().setup(),
    unlock: () => current().unlock(),
    reset: () => current().reset(),
    markVerified: () => current().markVerified(),
    verify: (options) => current().verify(options),
  };
}

/** Returns a function that asks the user to verify before an action. */
export function injectConfirm(): (message: string, options?: ConfirmOptions) => Promise<boolean> {
  const { apply, actions } = inject(DEFAULTS);
  return async (message, options) => {
    apply();
    return actions.confirm(message, options);
  };
}
