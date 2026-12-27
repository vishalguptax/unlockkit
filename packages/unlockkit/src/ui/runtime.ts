import { type ConfirmOptions, type ConfirmRequest, createConfirm } from "../core/confirm.ts";
import { createEngine } from "../core/engine.ts";
import type { Engine, EngineConfig, LockDetails, LockStatus } from "../core/types.ts";
import { type VerifyOptions, verify } from "../core/verify.ts";
import { showDialog } from "./dialog.ts";
import type { ScreenState } from "./screen.ts";
import type { LockText } from "./text.ts";

export interface RuntimeConfig extends EngineConfig {
  readonly text?: Partial<LockText> | undefined;
}

/** Puts custom content into the open confirm dialog and returns its cleanup. */
type FillDialog = (container: HTMLElement, request: ConfirmRequest) => () => void;

export interface Runtime {
  readonly engine: Engine;
  readonly confirm: (message: string, options?: ConfirmOptions) => Promise<boolean>;
  readonly verify: (options?: VerifyOptions) => Promise<boolean>;
  configure(config: RuntimeConfig): void;
  setDialogContent(fill: FillDialog | undefined): void;
  getScreenState(status: LockStatus, details: LockDetails): ScreenState;
  destroy(): void;
}

declare const process: { readonly env: { readonly NODE_ENV?: string } };

function isProduction(): boolean {
  try {
    // Bundlers replace exactly this expression. Browsers have no `process`, so testing for it
    // first would show the warnings in production.
    return process.env.NODE_ENV === "production";
  } catch {
    return false;
  }
}

function warn(message: string): void {
  if (!isProduction()) console.warn(`[unlockkit] ${message}`);
}

export function createRuntime(
  window: Window & typeof globalThis,
  initial: RuntimeConfig = {},
): Runtime {
  let config = initial;
  let fill: FillDialog | undefined;
  let cancelCustomDialog: (() => void) | undefined;
  let checkedRecovery = false;
  const engine = createEngine(window, config);

  const subscribe: Engine["subscribe"] = (listener, policy) => {
    if (!checkedRecovery) {
      checkedRecovery = true;
      // Later, because a framework subscribes its locks before it applies the config.
      queueMicrotask(() => {
        if (!config.onRecover) {
          warn("Set `onRecover`, or people who cannot unlock have no way back in.");
        }
      });
    }
    return engine.subscribe(listener, policy);
  };
  const confirm = createConfirm(engine, (request) => {
    const custom = fill;
    if (custom) cancelCustomDialog = request.cancel;
    return showDialog(
      window.document,
      request,
      config.text,
      custom && ((container) => custom(container, request)),
    );
  });

  return {
    engine: { ...engine, subscribe },
    confirm: confirm.ask,
    verify: (options) => verify(engine, options),
    configure(next) {
      engine.configure(next);
      config = next;
    },
    setDialogContent(next) {
      fill = next;
      // Without its content, an open custom dialog would block the page while empty.
      if (!next) cancelCustomDialog?.();
    },
    getScreenState(status, details) {
      return {
        ...details,
        status,
        setup: () => void engine.setup(),
        unlock: () => void engine.unlock(),
        recover: config.onRecover && (() => void engine.recover()),
      };
    },
    destroy() {
      confirm.destroy();
      engine.destroy();
    },
  };
}

let shared: Runtime | undefined;
let owner: object | undefined;
let isApplied = false;
const waiting = new Map<object, () => void>();
/** Actions that were called before their config was applied. */
const queued = new WeakMap<object, (() => void)[]>();

/** The page's one runtime. Browser only: on a server it would be shared between users. */
export function getRuntime(): Runtime {
  shared ??= createRuntime(window);
  return shared;
}

/**
 * Makes `claimant` the page's only config. Returns false when another one is active: its locks must
 * then show nothing, because the active account may be another one. `takeOver` runs once it is
 * this config's turn, for example after a page transition removed the first one.
 */
export function claimConfig(claimant: object, takeOver: () => void): boolean {
  if (owner !== undefined && owner !== claimant) {
    waiting.set(claimant, takeOver);
    warn("Only one `LockConfig` can be active on a page. Locks in this one stay hidden.");
    return false;
  }
  owner = claimant;
  return true;
}

/** Applies settings if `claimant` is the active config. Throws for invalid ones, and locks then wait. */
export function applyConfig(claimant: object, config: RuntimeConfig): boolean {
  if (owner !== claimant) return false;
  isApplied = false;
  getRuntime().configure(config);
  isApplied = true;
  const actions = queued.get(claimant);
  queued.delete(claimant);
  for (const action of actions ?? []) action();
  return true;
}

/** Whether the runtime uses this config's settings now. Until then, another account could show. */
export function isConfigActive(claimant: object): boolean {
  return owner === claimant && isApplied;
}

export interface LockActions {
  readonly lock: () => void;
  readonly reset: () => void;
  readonly setup: () => Promise<boolean>;
  readonly unlock: () => Promise<boolean>;
  readonly markVerified: () => void;
  readonly confirm: (message: string, options?: ConfirmOptions) => Promise<boolean>;
  readonly verify: (options?: VerifyOptions) => Promise<boolean>;
}

/** What components can do with the lock. Without a `claimant`, they are outside any config. */
export function createActions(claimant?: object): LockActions {
  const isActive = () => claimant === undefined || isConfigActive(claimant);
  /** An early call waits for its config, because until then it would reach another account. */
  const run = (action: () => void) => {
    if (claimant === undefined || isActive()) action();
    else queued.set(claimant, [...(queued.get(claimant) ?? []), action]);
  };
  return {
    lock: () => run(() => getRuntime().engine.lock()),
    reset: () => run(() => getRuntime().engine.reset()),
    // The rest does not wait: a late prompt would surprise, and a late session would be unsafe.
    setup: async () => isActive() && getRuntime().engine.setup(),
    unlock: async () => isActive() && getRuntime().engine.unlock(),
    markVerified: () => {
      if (isActive()) getRuntime().engine.markVerified();
    },
    confirm: async (message, options) => isActive() && getRuntime().confirm(message, options),
    verify: async (options) => isActive() && getRuntime().verify(options),
  };
}

export function releaseConfig(claimant: object): void {
  waiting.delete(claimant);
  if (owner !== claimant) return;
  isApplied = false;
  getRuntime().setDialogContent(undefined);
  getRuntime().configure({});
  const [next] = waiting;
  owner = next?.[0];
  if (!next) return;
  waiting.delete(next[0]);
  next[1]();
}
