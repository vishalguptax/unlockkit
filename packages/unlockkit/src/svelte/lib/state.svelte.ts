import { untrack } from "svelte";
import {
  type ConfirmOptions,
  getRuntime,
  type LockDetails,
  type LockPolicy,
  type LockStatus,
} from "../shared.ts";
import { getDefaults } from "./config.ts";
import type { UseLockResult } from "./types.ts";

const NO_DETAILS: LockDetails = { error: null, attempts: 0, canRecover: false };

/** Follows the lock from a component. The status is `pending` on the server and while hydrating. */
export function watchLock(getPolicy: () => LockPolicy): {
  readonly status: LockStatus;
  readonly details: LockDetails;
  readonly generation: number;
} {
  const defaults = getDefaults();
  // A new object for every change in the engine. Undefined until subscribed, which never happens
  // on a server.
  let change = $state.raw<object>();

  $effect(() => {
    if (!defaults.ready) return;
    const policy = getPolicy();
    return untrack(() => {
      const unsubscribe = getRuntime().engine.subscribe(() => {
        change = {};
      }, policy);
      change = {};
      return unsubscribe;
    });
  });

  // Derived, not set in the effect: effects run after content has rendered, so content for a new
  // account would show for a moment.
  const live = $derived(defaults.ready ? change : undefined);
  const status = $derived.by((): LockStatus => {
    if (!live) return "pending";
    try {
      return getRuntime().engine.getStatus(getPolicy());
    } catch {
      // Subscribing throws the same error to the app. Throwing here too would stop this update
      // and leave the content on the page.
      return "pending";
    }
  });
  const details = $derived(live ? getRuntime().engine.getDetails() : NO_DETAILS);
  // Also read while pending, so that kept content stays the same.
  const generation = $derived(change ? getRuntime().engine.getGeneration() : 0);

  return {
    get generation() {
      return generation;
    },
    get status() {
      return status;
    },
    get details() {
      return details;
    },
  };
}

/**
 * Status and actions for the page's lock, using the defaults of `LockConfig`.
 * Call it while a component is being created.
 */
export function useLock(): UseLockResult {
  const { lock, setup, unlock, reset, markVerified, verify } = getDefaults().actions;
  const current = watchLock(() => ({}));
  return {
    get status() {
      return current.status;
    },
    get isLocked() {
      return current.status !== "unlocked";
    },
    lock,
    setup,
    unlock,
    reset,
    markVerified,
    verify,
  };
}

/** Asks the user to verify before an action. Browser only. */
export function confirm(message: string, options?: ConfirmOptions): Promise<boolean> {
  return getRuntime().confirm(message, options);
}
