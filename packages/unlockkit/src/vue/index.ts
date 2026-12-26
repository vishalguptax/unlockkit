import {
  type AllowedComponentProps,
  type ComponentCustomProps,
  type ComputedRef,
  computed,
  defineComponent,
  Fragment,
  getCurrentInstance,
  h,
  type InjectionKey,
  inject,
  onBeforeMount,
  onBeforeUnmount,
  onBeforeUpdate,
  onMounted,
  type PropType,
  provide,
  type Ref,
  type SlotsType,
  shallowRef,
  Teleport,
  type VNodeChild,
  type VNodeProps,
  watch,
  watchEffect,
} from "vue";
import type { ConfirmOptions, ConfirmRequest } from "../core/confirm.ts";
import type { LockDetails, LockPolicy, LockStatus } from "../core/engine.ts";
import { claimConfig, getRuntime, type RuntimeConfig, releaseConfig } from "../ui/runtime.ts";
import { mountScreen, type Screen, type ScreenState } from "../ui/screen.ts";
import type { LockText } from "../ui/text.ts";

export type { ConfirmOptions, ConfirmRequest } from "../core/confirm.ts";
export type { Duration } from "../core/duration.ts";
export type { LockPolicy, LockStatus } from "../core/engine.ts";
export { UnlockError, type UnlockErrorCode } from "../core/errors.ts";
export type { ScreenState } from "../ui/screen.ts";
export type { LockText } from "../ui/text.ts";

export interface LockProps extends LockPolicy {
  readonly keepMounted?: boolean | undefined;
  readonly page?: boolean | undefined;
}

export interface LockConfigProps extends RuntimeConfig {}

export interface UseLockResult {
  readonly status: Readonly<Ref<LockStatus>>;
  readonly isLocked: Readonly<Ref<boolean>>;
  lock(): void;
  setup(): Promise<boolean>;
  unlock(): Promise<boolean>;
  reset(): void;
  /** Call only after your server confirmed a fresh login. */
  markVerified(): void;
}

type ScreenSlot = (state: ScreenState) => VNodeChild;

interface LockSlots {
  default?: () => VNodeChild;
  screen?: ScreenSlot;
}

interface LockConfigSlots {
  default?: () => VNodeChild;
  screen?: ScreenSlot;
  confirmScreen?: (request: ConfirmRequest) => VNodeChild;
}

/** Written out because the parameters of Vue's `DefineComponent` type differ between 3.4 and 3.5. */
type PublicComponent<Props, Slots> = new () => {
  $props: AllowedComponentProps & ComponentCustomProps & VNodeProps & Props;
  $slots: Slots;
};

interface Defaults {
  /** False until the surrounding config is applied. Until then, content for another account could show. */
  readonly ready: Readonly<Ref<boolean>>;
  /** Whose records are used. Content must not outlive a change. */
  readonly records: () => string;
  readonly screen: Readonly<Ref<ScreenSlot | undefined>>;
  readonly text: () => Partial<LockText> | undefined;
}

interface LockState {
  readonly status: LockStatus;
  readonly details: LockDetails;
}

const DEFAULTS: InjectionKey<Defaults> = Symbol("unlockkit");
const NO_DEFAULTS: Defaults = {
  ready: computed(() => true),
  records: () => "",
  screen: computed(() => undefined),
  text: () => undefined,
};
const PENDING: LockState = {
  status: "pending",
  details: { error: null, attempts: 0, canRecover: false },
};

// Vue turns an absent boolean into `false`, which would switch idle locking off or replace a
// default. `default: undefined` keeps it absent. `String` comes first so that "" stays an error.
const flag = { type: Boolean, default: undefined };
const duration = {
  type: [String, Number, Boolean] as PropType<LockPolicy["after"]>,
  default: undefined,
};
const policyProps = {
  after: duration,
  maxAge: duration,
  setup: String as PropType<LockPolicy["setup"]>,
};

function trackState(policy: () => LockPolicy): ComputedRef<LockState> {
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
          state.value = { status: engine.getStatus(current), details: engine.getDetails() };
        };
        onCleanup(engine.subscribe(read, current));
        read();
      },
      { immediate: true },
    );
  });
  return computed(() => (ready.value ? state.value : PENDING));
}

const BuiltInScreen = /*#__PURE__*/ defineComponent({
  name: "LockScreen",
  props: {
    state: { type: Object as PropType<ScreenState>, required: true },
    page: Boolean,
  },
  setup(props) {
    const { text } = inject(DEFAULTS, NO_DEFAULTS);
    const container = shallowRef<HTMLElement>();
    let screen: Screen | undefined;
    onMounted(() => {
      if (!container.value) return;
      const mounted = mountScreen(container.value);
      screen = mounted;
      watchEffect(() => mounted.update(props.state, { page: props.page, text: text() }));
    });
    onBeforeUnmount(() => screen?.destroy());
    return () => h("div", { ref: container });
  },
});

const LockComponent = /*#__PURE__*/ defineComponent({
  name: "Lock",
  props: { ...policyProps, keepMounted: flag, page: flag },
  slots: Object as SlotsType<LockSlots>,
  setup(props, { slots }) {
    const defaults = inject(DEFAULTS, NO_DEFAULTS);
    const state = trackState(() => ({
      after: props.after,
      maxAge: props.maxAge,
      setup: props.setup,
    }));
    const screenState = computed(() =>
      getRuntime().getScreenState(state.value.status, state.value.details),
    );
    let keptFor: string | null = null;

    const renderContent = (status: LockStatus) => {
      const locked = status !== "unlocked";
      const key = defaults.records();
      if (!locked) keptFor = key;
      // After an account change or a reset, the next user must not find the last one's input.
      else if (status === "setup" || keptFor !== key) keptFor = null;
      if (!props.keepMounted) return locked ? null : h(Fragment, { key }, [slots.default?.()]);
      if (keptFor === null) return null;
      const style = { display: locked ? "none" : "contents" };
      return h("div", { key, inert: locked, style }, [slots.default?.()]);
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
        renderContent(status),
        status === "pending" ? h("div", { "aria-busy": "true" }) : locked ? renderScreen() : null,
      ];
    };
  },
});

/** Hides its default slot until the user has unlocked. The slot is not created while locked. */
export const Lock: PublicComponent<LockProps, LockSlots> = LockComponent;

const LockConfigComponent = /*#__PURE__*/ defineComponent({
  name: "LockConfig",
  props: {
    ...policyProps,
    appName: String,
    accountId: String,
    rpId: String,
    lockOnHide: flag,
    persist: String as PropType<RuntimeConfig["persist"]>,
    text: Object as PropType<RuntimeConfig["text"]>,
    onRecover: Function as PropType<RuntimeConfig["onRecover"]>,
    onLock: Function as PropType<RuntimeConfig["onLock"]>,
    onUnlock: Function as PropType<RuntimeConfig["onUnlock"]>,
    onError: Function as PropType<RuntimeConfig["onError"]>,
  } satisfies Record<keyof RuntimeConfig, unknown>,
  slots: Object as SlotsType<LockConfigSlots>,
  setup(props, { slots }) {
    const claimant = {};
    const instance = getCurrentInstance();
    const outer = inject(DEFAULTS, NO_DEFAULTS);
    const applied = shallowRef(false);
    const screen = shallowRef(slots.screen);
    const dialog = shallowRef<{ container: HTMLElement; request: ConfirmRequest }>();
    let isActive = false;
    let release: (() => void) | undefined;

    const openDialog = (container: HTMLElement, request: ConfirmRequest) => {
      dialog.value = { container, request };
      // The content must exist when the dialog opens, so the browser can focus it.
      instance?.update();
      return () => {
        dialog.value = undefined;
      };
    };
    const applySlots = () => {
      screen.value = slots.screen;
      if (isActive) getRuntime().setDialogContent(slots.confirmScreen && openDialog);
    };
    const applyConfig = () => {
      // Vue logs an invalid config and goes on rendering, so locks wait for a valid one.
      applied.value = false;
      if (!isActive) return;
      getRuntime().configure({ ...props });
      applied.value = true;
    };

    // Runs only in the browser and before the slot is created, so no lock sees older settings.
    onBeforeMount(() => {
      isActive = claimConfig(claimant, () => {
        isActive = true;
        applySlots();
        applyConfig();
      });
      // Counts activity on pages without a lock, so locks elsewhere do not expire too early.
      const unsubscribe = getRuntime().engine.subscribe(() => undefined);
      release = () => {
        unsubscribe();
        releaseConfig(claimant);
      };
      applySlots();
      watch(() => ({ ...props }), applyConfig, { immediate: true });
    });
    onBeforeUpdate(applySlots);
    // Not `onUnmounted`: Vue skips that for a page that `Suspense` discards before showing it.
    onBeforeUnmount(() => release?.());

    provide(DEFAULTS, {
      ready: computed(() => applied.value && outer.ready.value),
      records: () => `${props.persist ?? "local"}:${props.accountId ?? "default"}`,
      screen,
      text: () => props.text,
    });
    return () => [
      slots.default?.(),
      dialog.value &&
        slots.confirmScreen &&
        h(Teleport, { to: dialog.value.container }, [slots.confirmScreen(dialog.value.request)]),
    ];
  },
});

/** Defaults for every lock on the page. Use one, near the root. */
export const LockConfig: PublicComponent<LockConfigProps, LockConfigSlots> = LockConfigComponent;

/** Status and actions for the page's lock, using the defaults of `LockConfig`. */
export function useLock(): UseLockResult {
  const state = trackState(() => ({}));
  return {
    status: computed(() => state.value.status),
    isLocked: computed(() => state.value.status !== "unlocked"),
    lock: () => getRuntime().engine.lock(),
    setup: () => getRuntime().engine.setup(),
    unlock: () => getRuntime().engine.unlock(),
    reset: () => getRuntime().engine.reset(),
    markVerified: () => getRuntime().engine.markVerified(),
  };
}

const confirm = (message: string, options?: ConfirmOptions): Promise<boolean> =>
  getRuntime().confirm(message, options);

/** Returns a function that asks the user to verify before an action. */
export function useConfirm(): typeof confirm {
  return confirm;
}
