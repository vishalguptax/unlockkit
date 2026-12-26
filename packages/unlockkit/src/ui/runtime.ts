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

/** The page's one runtime. Browser only: on a server it would be shared between users. */
export function getRuntime(): Runtime {
  shared ??= createRuntime(window);
  return shared;
}

/** Makes `claimant` the page's only config. Returns false when another one is active. */
export function claimConfig(claimant: object): boolean {
  if (owner !== undefined && owner !== claimant) {
    warn("Only one `LockConfig` can be active on a page. This one is ignored.");
    return false;
  }
  owner = claimant;
  return true;
}

export function releaseConfig(claimant: object): void {
  if (owner !== claimant) return;
  owner = undefined;
  getRuntime().setDialogContent(undefined);
  getRuntime().configure({});
}
