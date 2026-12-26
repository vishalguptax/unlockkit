import { type ReactNode, Suspense, useContext, useRef, useState } from "react";
import type { LockPolicy } from "../core/types.ts";
import { type GuardOptions, guardContent } from "../ui/guard.ts";
import { getRuntime } from "../ui/runtime.ts";
import { DefaultsContext, type RenderScreen, useBrowserLayoutEffect } from "./context.ts";
import { LockScreen } from "./lock-screen.tsx";
import { useStatus } from "./use-status.ts";

export interface LockProps extends LockPolicy {
  readonly children?: ReactNode;
  readonly keepMounted?: boolean | undefined;
  readonly page?: boolean | undefined;
  readonly screen?: RenderScreen | undefined;
}

// The same object each time, so React leaves the element's style to the guard.
const CONTENTS = { display: "contents" };

function GuardedContent({
  policy,
  generation,
  isActive,
  children,
}: GuardOptions & { readonly children: ReactNode }) {
  const container = useRef<HTMLDivElement>(null);
  useBrowserLayoutEffect(() => {
    if (!container.current) return;
    return guardContent(getRuntime().engine, container.current, {
      policy,
      generation,
      isActive,
    });
  }, [policy, generation, isActive]);
  return (
    <div ref={container} style={CONTENTS}>
      {children}
    </div>
  );
}

/** Hides `children` until the user has unlocked. Children are not created while locked. */
export function Lock({
  children,
  after,
  maxAge,
  setup,
  keepMounted = false,
  page = false,
  screen,
}: LockProps): ReactNode {
  const { policy, isReady, status, details, generation } = useStatus({ after, maxAge, setup });
  const defaults = useContext(DefaultsContext);
  const [keptFor, setKeptFor] = useState<number | null>(null);
  const locked = status !== "unlocked";
  // After an account change or a reset, the next user must not find the last one's input.
  const isStale = status === "setup" || (status !== "pending" && keptFor !== generation);
  const nextKeptFor = locked ? (isStale ? null : keptFor) : generation;
  if (nextKeptFor !== keptFor) setKeptFor(nextKeptFor);
  const contentFor = locked && !keepMounted ? null : nextKeptFor;

  return (
    <>
      {contentFor !== null && (
        <GuardedContent key={contentFor} policy={policy} generation={contentFor} isActive={isReady}>
          {children}
        </GuardedContent>
      )}
      {status === "pending" ? (
        <div aria-busy="true" />
      ) : (
        locked && (
          // Without this boundary, a screen that loads lazily would keep the old content in place.
          <Suspense fallback={<div aria-busy="true" />}>
            <LockScreen
              status={status}
              details={details}
              page={page}
              render={screen ?? defaults.screen}
            />
          </Suspense>
        )
      )}
    </>
  );
}
