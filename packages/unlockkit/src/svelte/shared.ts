// The published components stay source files, so they cannot hold their own copy of the shared
// code. tsdown builds this file to `dist/svelte/shared.js`, next to the component folders, and
// everything in the package then uses the same runtime.
export type { ConfirmOptions, ConfirmRequest } from "../core/confirm.ts";
export type { Duration } from "../core/duration.ts";
export { UnlockError, type UnlockErrorCode } from "../core/errors.ts";
export type { LockDetails, LockPolicy, LockStatus } from "../core/types.ts";
export type { VerifyOptions } from "../core/verify.ts";
export { guardContent } from "../ui/guard.ts";
export {
  applyConfig,
  claimConfig,
  createActions,
  getRuntime,
  type LockActions,
  type RuntimeConfig,
  releaseConfig,
} from "../ui/runtime.ts";
export { mountScreen, type ScreenState } from "../ui/screen.ts";
export type { LockText } from "../ui/text.ts";
