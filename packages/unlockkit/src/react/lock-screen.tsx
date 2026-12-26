import { type ReactNode, useContext, useMemo, useRef } from "react";
import type { LockDetails, LockStatus } from "../core/types.ts";
import { getRuntime } from "../ui/runtime.ts";
import { mountScreen, type Screen, type ScreenState } from "../ui/screen.ts";
import { DefaultsContext, type RenderScreen, useBrowserLayoutEffect } from "./context.ts";

function BuiltInScreen({ state, page }: { state: ScreenState; page: boolean }) {
  const { text } = useContext(DefaultsContext);
  const container = useRef<HTMLDivElement>(null);
  const screen = useRef<Screen | null>(null);

  useBrowserLayoutEffect(() => {
    if (!container.current) return;
    const mounted = mountScreen(container.current);
    screen.current = mounted;
    return () => {
      mounted.destroy();
      screen.current = null;
    };
  }, []);
  useBrowserLayoutEffect(() => screen.current?.update(state, { page, text }), [state, page, text]);

  return <div ref={container} />;
}

/** The lock's own screen, or the app's. */
export function LockScreen({
  status,
  details,
  page,
  render,
}: {
  status: LockStatus;
  details: LockDetails;
  page: boolean;
  render: RenderScreen | undefined;
}): ReactNode {
  const state = useMemo(() => getRuntime().getScreenState(status, details), [status, details]);
  return render ? render(state) : <BuiltInScreen state={state} page={page} />;
}
