// For `@unlockkit/angular` only, so that both packages share the page's one runtime. Not public API.
export type { LockDetails } from "./core/engine.ts";
export { claimConfig, getRuntime, releaseConfig } from "./ui/runtime.ts";
export { mountScreen } from "./ui/screen.ts";
