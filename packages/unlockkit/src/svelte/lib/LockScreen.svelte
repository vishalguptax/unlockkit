<script lang="ts">
import type { Snippet } from "svelte";
import {
  getRuntime,
  type LockDetails,
  type LockStatus,
  mountScreen,
  type ScreenState,
} from "../shared.ts";
import { getDefaults } from "./config.ts";

interface Props {
  readonly status: LockStatus;
  readonly details: LockDetails;
  readonly page: boolean;
  readonly screen: Snippet<[ScreenState]> | undefined;
}

const { status, details, page, screen }: Props = $props();
const defaults = getDefaults();
const current = $derived(getRuntime().getScreenState(status, details));

let container = $state<HTMLElement>();
$effect(() => {
  if (!container) return;
  const mounted = mountScreen(container);
  $effect(() => mounted.update(current, { page, text: defaults.text }));
  return () => mounted.destroy();
});
</script>

{#if screen}
  {@render screen(current)}
{:else}
  <div bind:this={container}></div>
{/if}
