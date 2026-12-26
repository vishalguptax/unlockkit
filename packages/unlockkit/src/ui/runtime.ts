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

declare const process: { readonly env: { readonly NODE_ENV?: string } } | undefined;

function warn(message: string): void {
  if (typeof process !== "undefined" && process.env.NODE_ENV === "production") return;
  console.warn(`[unlockkit] ${message}`);
}

export function createRuntime(
  window: Window & typeof globalThis,
  initial: RuntimeConfig = {},
): Runtime {
  let config = initial;
  let fill: FillDialog | undefined;
  let warned = false;
  const engine = createEngine(window, config);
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
    engine,
    confirm: confirm.ask,
    configure(next) {
      engine.configure(next);
      config = next;
    },
    setDialogContent(next) {
      fill = next;
    },
    getScreenState(status, details) {
      if (!config.onRecover && !warned) {
        warned = true;
        warn("Set `onRecover`, or people who cannot unlock have no way back in.");
      }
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
