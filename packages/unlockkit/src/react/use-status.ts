import { useCallback, useContext, useMemo, useSyncExternalStore } from "react";
import type { LockDetails, LockPolicy, LockStatus } from "../core/types.ts";
import { getRuntime } from "../ui/runtime.ts";
import { DefaultsContext } from "./context.ts";

const NO_DETAILS: LockDetails = { error: null, attempts: 0, canRecover: false };

interface LockView {
  readonly policy: LockPolicy;
  readonly isReady: () => boolean;
  readonly status: LockStatus;
  readonly details: LockDetails;
  readonly generation: number;
}

/** Follows the lock from a component. The status is `pending` on the server and while hydrating. */
export function useStatus({ after, maxAge, setup }: LockPolicy): LockView {
  const { ready, isActive } = useContext(DefaultsContext);
  const isReady = useCallback(() => ready && isActive(), [ready, isActive]);
  const policy = useMemo(() => ({ after, maxAge, setup }), [after, maxAge, setup]);
  const subscribe = useCallback(
    (listener: () => void) =>
      ready ? getRuntime().engine.subscribe(listener, policy) : () => undefined,
    [policy, ready],
  );
  const status = useSyncExternalStore<LockStatus>(
    subscribe,
    () => (isReady() ? getRuntime().engine.getStatus(policy) : "pending"),
    () => "pending",
  );
  const details = useSyncExternalStore(
    subscribe,
    () => (isReady() ? getRuntime().engine.getDetails() : NO_DETAILS),
    () => NO_DETAILS,
  );
  const generation = useSyncExternalStore(
    subscribe,
    () => (isReady() ? getRuntime().engine.getGeneration() : 0),
    () => 0,
  );
  return { policy, isReady, status, details, generation };
}
