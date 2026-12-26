import {
  computed,
  defineComponent,
  Fragment,
  h,
  inject,
  onMounted,
  type PropType,
  type SlotsType,
  shallowRef,
  type VNodeChild,
  watch,
} from "vue";
import type { LockPolicy } from "../core/types.ts";
import { type GuardOptions, guardContent } from "../ui/guard.ts";
import { getRuntime } from "../ui/runtime.ts";
import { DEFAULTS, NO_DEFAULTS, type PublicComponent, type ScreenSlot } from "./context.ts";
import { BuiltInScreen } from "./lock-screen.ts";
import { flag, policyProps } from "./props.ts";
import { type LockState, trackState } from "./track-state.ts";

export interface LockProps extends LockPolicy {
  readonly keepMounted?: boolean | undefined;
  readonly page?: boolean | undefined;
}

interface LockSlots {
  default?: () => VNodeChild;
  screen?: ScreenSlot;
}

// The same object each time, so Vue leaves the element's style to the guard.
const CONTENTS = { display: "contents" };

const GuardedContent = /*#__PURE__*/ defineComponent({
  name: "LockContent",
  props: { guard: { type: Object as PropType<GuardOptions>, required: true } },
  setup(props, { slots }) {
    const container = shallowRef<HTMLElement>();
    onMounted(() => {
      watch(
        () => props.guard,
        (guard, _, onCleanup) => {
          if (container.value) onCleanup(guardContent(getRuntime().engine, container.value, guard));
        },
        { immediate: true, flush: "sync" },
      );
    });
    return () => h("div", { ref: container, style: CONTENTS }, slots.default?.());
  },
});

const LockComponent = /*#__PURE__*/ defineComponent({
  name: "Lock",
  props: { ...policyProps, keepMounted: flag, page: flag },
  slots: Object as SlotsType<LockSlots>,
  setup(props, { slots }) {
    const defaults = inject(DEFAULTS, NO_DEFAULTS);
    const policy = computed(() => ({
      after: props.after,
      maxAge: props.maxAge,
      setup: props.setup,
    }));
    const state = trackState(() => policy.value);
    const screenState = computed(() =>
      getRuntime().getScreenState(state.value.status, state.value.details),
    );
    let keptFor: number | null = null;
    const guard = computed(() => {
      const isReady = defaults.ready.value;
      return { policy: policy.value, isActive: () => isReady };
    });

    const renderContent = ({ status, generation }: LockState) => {
      if (status === "unlocked") keptFor = generation;
      // After an account change or a reset, the next user must not find the last one's input.
      else if (status === "setup" || (status !== "pending" && keptFor !== generation)) {
        keptFor = null;
      }
      if (keptFor === null || (status !== "unlocked" && !props.keepMounted)) return null;
      return h(
        GuardedContent,
        { key: keptFor, guard: { ...guard.value, generation: keptFor } },
        { default: () => slots.default?.() },
      );
    };
    const renderScreen = () => {
      const custom = slots.screen ?? defaults.screen.value;
      return custom
        ? h(Fragment, null, [custom(screenState.value)])
        : h(BuiltInScreen, { state: screenState.value, page: props.page ?? false });
    };
    return () => {
      const { status } = state.value;
      const locked = status !== "unlocked";
      return [
        renderContent(state.value),
        status === "pending" ? h("div", { "aria-busy": "true" }) : locked ? renderScreen() : null,
      ];
    };
  },
});

/** Hides its default slot until the user has unlocked. The slot is not created while locked. */
export const Lock: PublicComponent<LockProps, LockSlots> = LockComponent;
