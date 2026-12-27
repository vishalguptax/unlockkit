import type { LockPolicy, LockStatus } from "./core/types.ts";
import { createRuntime, type Runtime, type RuntimeConfig } from "./ui/runtime.ts";

export interface LockController {
  getStatus(policy?: LockPolicy): LockStatus;
  /** Calls `listener` when the status for `policy` changes. */
  subscribe(listener: () => void, policy?: LockPolicy): () => void;
  setup(): Promise<boolean>;
  unlock(): Promise<boolean>;
  lock(): void;
  reset(): void;
  /** Call only after your server confirmed a fresh login. */
  markVerified(): void;
  readonly confirm: Runtime["confirm"];
  /** Asks the device without a dialog. Call it directly from a click. */
  readonly verify: Runtime["verify"];
  destroy(): void;
}

/** The lock without a framework. Browser only. */
export function createLock(config: RuntimeConfig = {}): LockController {
  const { engine, confirm, verify, destroy } = createRuntime(window, config);
  const { getStatus, subscribe, setup, unlock, lock, reset, markVerified } = engine;
  return {
    getStatus,
    subscribe,
    setup,
    unlock,
    lock,
    reset,
    markVerified,
    confirm,
    verify,
    destroy,
  };
}
