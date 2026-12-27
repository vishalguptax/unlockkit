export {
  type ConfirmOptions,
  type ConfirmRequest,
  type Duration,
  type LockPolicy,
  type LockStatus,
  type LockText,
  type ScreenState,
  UnlockError,
  type UnlockErrorCode,
  type VerifyOptions,
} from "../shared.ts";
export { default as Lock } from "./Lock.svelte";
export { default as LockConfig } from "./LockConfig.svelte";
export { confirm, useLock } from "./state.svelte.ts";
export type { LockConfigProps, LockProps, UseLockResult } from "./types.ts";
