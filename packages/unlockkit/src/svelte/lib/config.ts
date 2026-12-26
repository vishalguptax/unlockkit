import { getContext, type Snippet, setContext } from "svelte";
import type { LockText, ScreenState } from "../shared.ts";

/** What a `LockConfig` gives to the locks inside it. Its members are reactive getters. */
export interface Defaults {
  /** False until the config is applied. Until then, content for another account could show. */
  readonly ready: boolean;
  /** Names the stored records in use. It differs for each account. */
  readonly records: string;
  readonly screen?: Snippet<[ScreenState]> | undefined;
  readonly text?: Partial<LockText> | undefined;
}

const KEY = Symbol("unlockkit");
const NO_CONFIG: Defaults = { ready: true, records: "" };

export const getDefaults = (): Defaults => getContext<Defaults | undefined>(KEY) ?? NO_CONFIG;

export function setDefaults(defaults: Defaults): void {
  setContext(KEY, defaults);
}
