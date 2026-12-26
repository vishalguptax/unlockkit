// For `@unlockkit/angular` only, so that both packages share the page's one runtime. Not public API.
export type { LockDetails } from "./core/types.ts";
export { setHidden } from "./ui/guard.ts";
export {
  applyConfig,
  claimConfig,
  createActions,
  getRuntime,
  type LockActions,
  releaseConfig,
} from "./ui/runtime.ts";
export { mountScreen } from "./ui/screen.ts";
