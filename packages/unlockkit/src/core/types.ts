import type { Duration } from "./duration.ts";
import type { UnlockError } from "./errors.ts";

export type LockStatus = "pending" | "setup" | "locked" | "verifying" | "unlocked" | "unsupported";

export interface LockPolicy {
  readonly after?: Duration | false | undefined;
  readonly maxAge?: Duration | false | undefined;
  readonly setup?: "required" | "optional" | undefined;
}

export interface EngineConfig extends LockPolicy {
  readonly appName?: string | undefined;
  readonly accountId?: string | undefined;
  readonly rpId?: string | undefined;
  readonly lockOnHide?: boolean | undefined;
  readonly persist?: "local" | "memory" | undefined;
  readonly onRecover?: (() => void | Promise<void>) | undefined;
  readonly onLock?: (() => void) | undefined;
  readonly onUnlock?: (() => void) | undefined;
  readonly onError?: ((error: UnlockError) => void) | undefined;
}

export interface LockDetails {
  readonly error: UnlockError | null;
  readonly attempts: number;
  readonly canRecover: boolean;
}

export interface Engine {
  getStatus(policy?: LockPolicy): LockStatus;
  /** The same object until something in it changes. */
  getDetails(): LockDetails;
  /** Changes whenever the records may belong to another person, after an account change or a reset. */
  getGeneration(): number;
  /** Calls `listener` when the status for `policy`, the details or the generation change. */
  subscribe(listener: () => void, policy?: LockPolicy): () => void;
  configure(config: EngineConfig): void;
  setup(): Promise<boolean>;
  unlock(): Promise<boolean>;
  /** Verifies the user for one action, without unlocking content. */
  verifyAction(signal?: AbortSignal, onError?: (error: UnlockError) => void): Promise<boolean>;
  isPromptOpen(): boolean;
  wasVerifiedWithin(ms: number): boolean;
  getSetupState(): SetupState;
  /** Aborts when open and waiting confirmations no longer apply, such as after an account change. */
  getPromptSignal(): AbortSignal;
  checkSupport(): Promise<UnlockError | null>;
  /** Starts a session without the device, after the app's server confirmed a fresh login. */
  markVerified(): void;
  lock(): void;
  reset(): void;
  recover(): Promise<void>;
  destroy(): void;
}

export type SetupState = "none" | "ready" | "damaged";
