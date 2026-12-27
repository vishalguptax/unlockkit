"use client";

export type { ConfirmOptions, ConfirmRequest } from "../core/confirm.ts";
export type { Duration } from "../core/duration.ts";
export { UnlockError, type UnlockErrorCode } from "../core/errors.ts";
export type { LockPolicy, LockStatus } from "../core/types.ts";
export type { VerifyOptions } from "../core/verify.ts";
export type { ScreenState } from "../ui/screen.ts";
export type { LockText } from "../ui/text.ts";

export { Lock, type LockProps } from "./lock.tsx";
export { LockConfig, type LockConfigProps } from "./lock-config.tsx";
export { type UseLockResult, useConfirm, useLock } from "./use-lock.ts";
