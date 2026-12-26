import { type Duration, parseDuration } from "./duration.ts";
import type { Engine } from "./engine.ts";

export interface ConfirmOptions {
  readonly actionLabel?: string | undefined;
  readonly signal?: AbortSignal | undefined;
  /** Skip the dialog if the user was verified this recently. */
  readonly within?: Duration | undefined;
}

export interface ConfirmRequest {
  readonly message: string;
  readonly actionLabel: string | undefined;
  readonly needsSetup: boolean;
  /** Opens the system prompt. Call it directly from a click. */
  approve(): void;
  cancel(): void;
}

/** Shows the dialog and returns a function that closes it. */
type ShowConfirm = (request: ConfirmRequest) => () => void;

export interface Confirm {
  ask(message: string, options?: ConfirmOptions): Promise<boolean>;
  destroy(): void;
}

export function createConfirm(engine: Engine, show: ShowConfirm): Confirm {
  const destroyed = new AbortController();
  let last: Promise<unknown> = Promise.resolve();

  function openDialog(
    message: string,
    actionLabel: string | undefined,
    sources: readonly AbortSignal[],
  ): Promise<boolean> {
    const needsSetup = engine.getSetupState() === "none";
    return new Promise((resolve, reject) => {
      const prompt = new AbortController();
      const progress = { approved: false, done: false };
      let close: (() => void) | undefined;

      const finish = (result: boolean) => {
        if (progress.done) return;
        progress.done = true;
        for (const source of sources) source.removeEventListener("abort", cancel);
        // Answer first: closing can run the app's code, which may throw.
        resolve(result);
        close?.();
      };
      const cancel = () => {
        prompt.abort();
        finish(false);
      };
      const approve = () => {
        if (progress.approved || progress.done) return;
        progress.approved = true;
        void engine.verifyAction(prompt.signal).then(finish, cancel);
      };

      for (const source of sources) source.addEventListener("abort", cancel);
      try {
        close = show({ message, actionLabel, needsSetup, approve, cancel });
      } catch (cause) {
        reject(cause);
        cancel();
      }
      if (progress.done) close?.();
    });
  }

  async function next(
    message: string,
    { actionLabel, signal }: ConfirmOptions,
    within: number,
    scope: AbortSignal,
  ): Promise<boolean> {
    const sources = [destroyed.signal, scope, ...(signal ? [signal] : [])];
    const stopped = () => sources.some((source) => source.aborted);
    if (stopped()) return false;
    if (engine.wasVerifiedWithin(within)) return true;
    const unsupported = await engine.checkSupport();
    if (stopped()) return false;
    // Fails without opening a prompt, and reports the reason to the app.
    const state = engine.getSetupState();
    if (state === "damaged" || (unsupported && state === "none"))
      return engine.verifyAction(signal);
    return openDialog(message, actionLabel, sources);
  }

  return {
    async ask(message, options = {}) {
      const within = options.within === undefined ? 0 : parseDuration(options.within, "within");
      const scope = engine.getPromptSignal();
      const result = last.then(() => next(message, options, within, scope));
      // The caller receives a failure through `result`; the queue only needs to know it ended.
      last = result.catch(() => undefined);
      return result;
    },
    destroy: () => destroyed.abort(),
  };
}
