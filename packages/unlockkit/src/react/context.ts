import { type Context, createContext, type ReactNode, useEffect, useLayoutEffect } from "react";
import { createActions, type LockActions } from "../ui/runtime.ts";
import type { ScreenState } from "../ui/screen.ts";
import type { LockText } from "../ui/text.ts";

export type RenderScreen = (state: ScreenState) => ReactNode;

export interface Defaults {
  /** False until the surrounding config is applied. Until then, content for another account could show. */
  readonly ready: boolean;
  /** The same, but live: React can hide a config and release it without rendering its children. */
  readonly isActive: () => boolean;
  readonly actions: LockActions;
  readonly screen?: RenderScreen | undefined;
  readonly text?: Partial<LockText> | undefined;
}

export const DefaultsContext: Context<Defaults> = createContext<Defaults>({
  ready: true,
  isActive: () => true,
  actions: createActions(),
});

// React 18 warns about layout effects on the server, where they do nothing.
export const useBrowserLayoutEffect: typeof useEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;
