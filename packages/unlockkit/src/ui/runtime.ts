import { type ConfirmOptions, type ConfirmRequest, createConfirm } from "../core/confirm.ts";
import {
  createEngine,
  type Engine,
  type EngineConfig,
  type LockDetails,
  type LockStatus,
} from "../core/engine.ts";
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
const waiting = new Map<object, () => void>();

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

export function releaseConfig(claimant: object): void {
  waiting.delete(claimant);
  if (owner !== claimant) return;
  getRuntime().setDialogContent(undefined);
  getRuntime().configure({});
  const [next] = waiting;
  owner = next?.[0];
  if (!next) return;
  waiting.delete(next[0]);
  next[1]();
}
