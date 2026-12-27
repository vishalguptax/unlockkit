export type {
  ConfirmOptions,
  ConfirmRequest,
  Duration,
  LockPolicy,
  LockStatus,
  LockText,
  ScreenState,
  UnlockErrorCode,
  VerifyOptions,
} from "unlockkit";
export { UnlockError } from "unlockkit";
export { type LockConfig, provideLock } from "./config.ts";
export { type InjectLockResult, injectConfirm, injectLock } from "./inject-lock.ts";
export { Lock, type LockScreenContext } from "./lock.ts";
