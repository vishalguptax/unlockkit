import type { PropType } from "vue";
import type { LockPolicy } from "../core/types.ts";

interface OptionalProp<Type> {
  type: PropType<Type>;
  default: undefined;
}

// Vue turns an absent boolean into `false`, which would switch idle locking off or replace a
// default. `default: undefined` keeps it absent. `String` comes first so that "" stays an error.
export const flag: OptionalProp<boolean> = { type: Boolean, default: undefined };
const duration: OptionalProp<LockPolicy["after"]> = {
  type: [String, Number, Boolean] as PropType<LockPolicy["after"]>,
  default: undefined,
};
export const policyProps: {
  after: OptionalProp<LockPolicy["after"]>;
  maxAge: OptionalProp<LockPolicy["maxAge"]>;
  setup: PropType<LockPolicy["setup"]>;
} = {
  after: duration,
  maxAge: duration,
  setup: String as PropType<LockPolicy["setup"]>,
};
