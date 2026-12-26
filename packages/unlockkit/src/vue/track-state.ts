import { type ComputedRef, computed, inject, onMounted, shallowRef, watch } from "vue";
import type { LockDetails, LockPolicy, LockStatus } from "../core/types.ts";
import { getRuntime } from "../ui/runtime.ts";
import { DEFAULTS, NO_DEFAULTS } from "./context.ts";

export interface LockState {
  readonly status: LockStatus;
  readonly details: LockDetails;
  readonly generation: number;
}

const PENDING: LockState = {
  status: "pending",
  details: { error: null, attempts: 0, canRecover: false },
  generation: 0,
};

/** Follows the lock from a component. The status is `pending` on the server and while hydrating. */
export function trackState(policy: () => LockPolicy): ComputedRef<LockState> {
  const { ready } = inject(DEFAULTS, NO_DEFAULTS);
  const state = shallowRef(PENDING);
  // Starts after mounting, so the first render equals the server's.
  onMounted(() => {
    watch(
      policy,
      (current, _, onCleanup) => {
        // An invalid duration throws below. Vue only logs that, so the old status must not remain.
        state.value = PENDING;
        const { engine } = getRuntime();
        const read = () => {
          state.value = {
            status: engine.getStatus(current),
            details: engine.getDetails(),
            generation: engine.getGeneration(),
          };
        };
        onCleanup(engine.subscribe(read, current));
        read();
      },
      { immediate: true },
    );
  });
  return computed(() => (ready.value ? state.value : PENDING));
}
