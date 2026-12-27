import type { Snippet } from "svelte";
import type {
  ConfirmRequest,
  LockPolicy,
  LockStatus,
  RuntimeConfig,
  ScreenState,
  VerifyOptions,
} from "../shared.ts";

export interface LockProps extends LockPolicy {
  readonly children?: Snippet | undefined;
  readonly keepMounted?: boolean | undefined;
  readonly page?: boolean | undefined;
  readonly screen?: Snippet<[ScreenState]> | undefined;
}

export interface LockConfigProps extends RuntimeConfig {
  readonly children?: Snippet | undefined;
  readonly screen?: Snippet<[ScreenState]> | undefined;
  readonly confirmScreen?: Snippet<[ConfirmRequest]> | undefined;
}

/** `status` and `isLocked` are reactive. Read them from this object, because copies do not update. */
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
