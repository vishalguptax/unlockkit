import { type Duration, parseDuration } from "./duration.ts";
import type { Engine } from "./engine.ts";

interface ConfirmOptions {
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

  function openDialog(message: string, { actionLabel, signal }: ConfirmOptions): Promise<boolean> {
    const needsSetup = !engine.hasCredential();
    return new Promise((resolve) => {
      const prompt = new AbortController();
      const sources = signal ? [signal, destroyed.signal] : [destroyed.signal];
      const progress = { approved: false, done: false };
      let close: (() => void) | undefined;

      const finish = (result: boolean) => {
        if (progress.done) return;
        progress.done = true;
        for (const source of sources) source.removeEventListener("abort", cancel);
        close?.();
        resolve(result);
      };
      const cancel = () => {
        prompt.abort();
        finish(false);
      };
      const approve = () => {
        if (progress.approved || progress.done) return;
        progress.approved = true;
        void engine.verifyAction(prompt.signal).then(finish);
      };

      for (const source of sources) source.addEventListener("abort", cancel);
      close = show({ message, actionLabel, needsSetup, approve, cancel });
      if (progress.done) close();
    });
  }

  async function next(message: string, options: ConfirmOptions, within: number): Promise<boolean> {
    const { signal } = options;
    const stopped = () => destroyed.signal.aborted || signal?.aborted;
    if (stopped()) return false;
    if (engine.wasVerifiedWithin(within)) return true;
    const unsupported = await engine.checkSupport();
    if (stopped()) return false;
    // Fails without opening a prompt, and reports the reason to the app.
    if (unsupported && !engine.hasCredential()) return engine.verifyAction(signal);
    return openDialog(message, options);
  }

  return {
    async ask(message, options = {}) {
      const within = options.within === undefined ? 0 : parseDuration(options.within, "within");
      const result = last.then(() => next(message, options, within));
      // The caller receives a failure through `result`; the queue only needs to know it ended.
      last = result.catch(() => undefined);
      return result;
    },
    destroy: () => destroyed.abort(),
  };
}
