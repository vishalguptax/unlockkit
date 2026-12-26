import {
  type Component,
  defineComponent,
  h,
  inject,
  onBeforeUnmount,
  onMounted,
  type PropType,
  shallowRef,
  watchEffect,
} from "vue";
import { mountScreen, type Screen, type ScreenState } from "../ui/screen.ts";
import { DEFAULTS, NO_DEFAULTS } from "./context.ts";

interface Props {
  readonly state: ScreenState;
  readonly page: boolean;
}

export const BuiltInScreen: Component<Props> = /*#__PURE__*/ defineComponent({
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
