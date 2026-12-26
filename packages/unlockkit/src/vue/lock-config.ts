import {
  computed,
  defineComponent,
  getCurrentInstance,
  h,
  inject,
  onActivated,
  onBeforeMount,
  onBeforeUnmount,
  onBeforeUpdate,
  onDeactivated,
  type PropType,
  provide,
  type SlotsType,
  shallowRef,
  Teleport,
  type VNodeChild,
  watch,
} from "vue";
import type { ConfirmRequest } from "../core/confirm.ts";
import {
  applyConfig,
  claimConfig,
  createActions,
  getRuntime,
  type RuntimeConfig,
  releaseConfig,
} from "../ui/runtime.ts";
import { DEFAULTS, NO_DEFAULTS, type PublicComponent, type ScreenSlot } from "./context.ts";
import { flag, policyProps } from "./props.ts";

export interface LockConfigProps extends RuntimeConfig {}

interface LockConfigSlots {
  default?: () => VNodeChild;
  screen?: ScreenSlot;
  confirmScreen?: (request: ConfirmRequest) => VNodeChild;
}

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
    const applyProps = () => {
      // Vue logs an invalid config and goes on rendering, so locks wait for a valid one.
      applied.value = false;
      applied.value = applyConfig(claimant, { ...props });
    };

    // Runs only in the browser and before the slot is created, so no lock sees older settings.
    const claim = () => {
      isActive = claimConfig(claimant, () => {
        isActive = true;
        applySlots();
        applyProps();
      });
      // Counts activity on pages without a lock, so locks elsewhere do not expire too early.
      const unsubscribe = getRuntime().engine.subscribe(() => undefined);
      release = () => {
        release = undefined;
        isActive = false;
        applied.value = false;
        unsubscribe();
        releaseConfig(claimant);
      };
      applySlots();
    };
    onBeforeMount(() => {
      claim();
      watch(() => ({ ...props }), applyProps, { immediate: true });
    });
    onBeforeUpdate(applySlots);
    // Not `onUnmounted`: Vue skips that for a page that `Suspense` discards before showing it.
    onBeforeUnmount(() => release?.());
    // A page cached by `KeepAlive` must not block the config of the page that replaced it.
    onDeactivated(() => release?.());
    onActivated(() => {
      if (release) return;
      claim();
      applyProps();
    });

    provide(DEFAULTS, {
      ready: computed(() => applied.value && outer.ready.value),
      actions: createActions(claimant),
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
