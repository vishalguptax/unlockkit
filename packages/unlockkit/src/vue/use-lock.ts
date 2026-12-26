import { computed, inject, type Ref } from "vue";
import type { ConfirmOptions } from "../core/confirm.ts";
import type { LockStatus } from "../core/types.ts";
import { DEFAULTS, NO_DEFAULTS } from "./context.ts";
import { trackState } from "./track-state.ts";

export interface UseLockResult {
  readonly status: Readonly<Ref<LockStatus>>;
  readonly isLocked: Readonly<Ref<boolean>>;
  lock(): void;
  setup(): Promise<boolean>;
  unlock(): Promise<boolean>;
  reset(): void;
  /** Call only after your server confirmed a fresh login. */
  markVerified(): void;
}

/** Status and actions for the page's lock, using the defaults of `LockConfig`. */
export function useLock(): UseLockResult {
  const { lock, setup, unlock, reset, markVerified } = inject(DEFAULTS, NO_DEFAULTS).actions;
  const state = trackState(() => ({}));
  return {
    status: computed(() => state.value.status),
    isLocked: computed(() => state.value.status !== "unlocked"),
    lock,
    setup,
    unlock,
    reset,
    markVerified,
  };
}

/** Returns a function that asks the user to verify before an action. */
export function useConfirm(): (message: string, options?: ConfirmOptions) => Promise<boolean> {
  return inject(DEFAULTS, NO_DEFAULTS).actions.confirm;
}
