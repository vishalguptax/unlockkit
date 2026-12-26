import { type ReactNode, useCallback, useMemo, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import type { ConfirmRequest } from "../core/confirm.ts";
import {
  applyConfig,
  claimConfig,
  createActions,
  getRuntime,
  isConfigActive,
  type RuntimeConfig,
  releaseConfig,
} from "../ui/runtime.ts";
import { DefaultsContext, type RenderScreen, useBrowserLayoutEffect } from "./context.ts";

export interface LockConfigProps extends RuntimeConfig {
  readonly children?: ReactNode;
  readonly screen?: RenderScreen | undefined;
  readonly confirmScreen?: ((request: ConfirmRequest) => ReactNode) | undefined;
}

/** Defaults for every lock on the page. Use one, near the root. */
export function LockConfig({
  children,
  screen,
  confirmScreen,
  ...config
}: LockConfigProps): ReactNode {
  const [claimant] = useState(() => ({}));
  const [dialog, setDialog] = useState<{ container: HTMLElement; request: ConfirmRequest }>();
  const records = `${config.persist ?? "local"}:${config.accountId ?? "default"}`;
  const [applied, setApplied] = useState<string>();
  const [, setTurn] = useState(0);

  useBrowserLayoutEffect(() => {
    claimConfig(claimant, () => setTurn((turn) => turn + 1));
    // Counts activity on pages without a lock, so locks elsewhere do not expire too early.
    const unsubscribe = getRuntime().engine.subscribe(() => undefined);
    return () => {
      unsubscribe();
      releaseConfig(claimant);
      // React also runs this when it hides the page, and shows it again without a new state.
      setApplied(undefined);
    };
  }, [claimant]);
  useBrowserLayoutEffect(() => {
    if (!applyConfig(claimant, config)) return;
    getRuntime().setDialogContent(
      confirmScreen &&
        ((container, request) => {
          flushSync(() => setDialog({ container, request }));
          return () => setDialog(undefined);
        }),
    );
    setApplied(records);
  });
  const isActive = useCallback(() => isConfigActive(claimant), [claimant]);
  const actions = useMemo(() => createActions(claimant), [claimant]);

  const { text } = config;
  const ready = applied === records;
  const defaults = useMemo(
    () => ({ ready, isActive, actions, screen, text }),
    [ready, isActive, actions, screen, text],
  );
  return (
    <DefaultsContext.Provider value={defaults}>
      {children}
      {dialog && confirmScreen && createPortal(confirmScreen(dialog.request), dialog.container)}
    </DefaultsContext.Provider>
  );
}
