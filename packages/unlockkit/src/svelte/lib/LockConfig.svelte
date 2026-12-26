<!--
  @component
  Defaults for every lock on the page. Use one, near the root.
-->
<script lang="ts">
import { getAllContexts, mount, unmount, untrack } from "svelte";
import { applyConfig, claimConfig, createActions, getRuntime, releaseConfig } from "../shared.ts";
import ConfirmScreen from "./ConfirmScreen.svelte";
import { getDefaults, setDefaults } from "./config.ts";
import type { LockConfigProps } from "./types.ts";

const { children, screen, confirmScreen, ...config }: LockConfigProps = $props();

const outer = getDefaults();
const claimant = {};
let active = $state(false);
const records = $derived(`${config.persist ?? "local"}:${config.accountId ?? "default"}`);
let applied = $state<string>();
let failure = $state.raw<{ readonly cause: unknown }>();
const ready = $derived(outer.ready && applied === records);

setDefaults({
  get ready() {
    return ready;
  },
  actions: createActions(claimant),
  get screen() {
    return screen;
  },
  get text() {
    return config.text;
  },
});
const context = getAllContexts();

// `untrack` below keeps the app's callbacks from becoming dependencies of these effects.
// Before the children exist, so an action in a child's `onMount` reaches the right account.
$effect.pre(() =>
  untrack(() => {
    active = claimConfig(claimant, () => {
      active = true;
    });
    // Counts activity on pages without a lock, so locks elsewhere do not expire too early.
    const unsubscribe = getRuntime().engine.subscribe(() => undefined);
    return () => {
      unsubscribe();
      releaseConfig(claimant);
    };
  }),
);
$effect.pre(() => {
  const next = { ...config };
  const name = records;
  if (!active) return;
  untrack(() => {
    try {
      applied = applyConfig(claimant, next) ? name : undefined;
      failure = undefined;
    } catch (cause) {
      applied = undefined;
      failure = { cause };
    }
  });
});
// Svelte drops the changes of an effect that throws. Throwing in a later one lets the locks hide
// their content first.
$effect(() => {
  if (failure) throw failure.cause;
});
$effect(() => {
  const custom = confirmScreen;
  if (!active) return;
  getRuntime().setDialogContent(
    custom &&
      ((target, request) => {
        const mounted = mount(ConfirmScreen, {
          target,
          props: { screen: custom, request },
          context,
        });
        return () => void unmount(mounted);
      }),
  );
});
</script>

{@render children?.()}
