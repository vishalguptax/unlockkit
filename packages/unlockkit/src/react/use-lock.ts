import { useContext, useMemo } from "react";
import type { ConfirmOptions } from "../core/confirm.ts";
import type { LockStatus } from "../core/types.ts";
import type { VerifyOptions } from "../core/verify.ts";
import { DefaultsContext } from "./context.ts";
import { useStatus } from "./use-status.ts";

export interface UseLockResult {
  readonly status: LockStatus;
  readonly isLocked: boolean;
  lock(): void;
  setup(): Promise<boolean>;
  unlock(): Promise<boolean>;
  reset(): void;
  /** Call only after your server confirmed a fresh login. */
  markVerified(): void;
  /** Asks the device without a dialog. Call it directly from a click. */
  verify(options?: VerifyOptions): Promise<boolean>;
}

/** Status and actions for the page's lock, using the defaults of `LockConfig`. */
export function useLock(): UseLockResult {
  const { status } = useStatus({});
  const { actions } = useContext(DefaultsContext);
  return useMemo(() => {
    const { lock, setup, unlock, reset, markVerified, verify } = actions;
    return {
      status,
      isLocked: status !== "unlocked",
      lock,
      setup,
      unlock,
      reset,
      markVerified,
      verify,
    };
  }, [status, actions]);
}

/** Returns a function that asks the user to verify before an action. */
export function useConfirm(): (message: string, options?: ConfirmOptions) => Promise<boolean> {
  return useContext(DefaultsContext).actions.confirm;
}
