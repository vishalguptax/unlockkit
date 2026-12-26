import {
  type AllowedComponentProps,
  type ComponentCustomProps,
  computed,
  type InjectionKey,
  type Ref,
  type VNodeChild,
  type VNodeProps,
} from "vue";
import { createActions, type LockActions } from "../ui/runtime.ts";
import type { ScreenState } from "../ui/screen.ts";
import type { LockText } from "../ui/text.ts";

export type ScreenSlot = (state: ScreenState) => VNodeChild;

/** Written out because the parameters of Vue's `DefineComponent` type differ between 3.4 and 3.5. */
export type PublicComponent<Props, Slots> = new () => {
  $props: AllowedComponentProps & ComponentCustomProps & VNodeProps & Props;
  $slots: Slots;
};

export interface Defaults {
  /** False until the surrounding config is applied. Until then, content for another account could show. */
  readonly ready: Readonly<Ref<boolean>>;
  readonly actions: LockActions;
  readonly screen: Readonly<Ref<ScreenSlot | undefined>>;
  readonly text: () => Partial<LockText> | undefined;
}

export const DEFAULTS: InjectionKey<Defaults> = Symbol("unlockkit");
export const NO_DEFAULTS: Defaults = {
  ready: computed(() => true),
  actions: createActions(),
  screen: computed(() => undefined),
  text: () => undefined,
};
