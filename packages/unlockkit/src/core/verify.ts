import { type Duration, parseDuration } from "./duration.ts";
import type { UnlockError } from "./errors.ts";
import type { Engine } from "./types.ts";

export interface VerifyOptions {
  readonly signal?: AbortSignal | undefined;
  /** Skip the prompt if the user was verified this recently. */
  readonly within?: Duration | undefined;
  /** Why this prompt failed. The app-wide `onError` is called as well. */
  readonly onError?: ((error: UnlockError) => void) | undefined;
}

/**
 * Asks the device without any interface of our own. Nothing may be awaited before the prompt,
 * because browsers can drop a click's permission after a delay.
 */
export async function verify(
  engine: Engine,
  { signal, within, onError }: VerifyOptions = {},
): Promise<boolean> {
  const recent = within === undefined ? 0 : parseDuration(within, "within");
  if (signal?.aborted) return false;
  if (engine.wasVerifiedWithin(recent)) return true;
  // A second prompt would stop the first one, so a double click would cancel itself.
  if (engine.isPromptOpen()) return false;
  return engine.verifyAction(signal, onError);
}
