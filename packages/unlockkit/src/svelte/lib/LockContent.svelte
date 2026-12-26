<script lang="ts">
import { type Snippet, untrack } from "svelte";
import { getRuntime, guardContent, type LockPolicy } from "../shared.ts";
import { getDefaults } from "./config.ts";

interface Props {
  readonly policy: LockPolicy;
  readonly generation: number;
  readonly children: Snippet | undefined;
}

const { policy, generation, children }: Props = $props();
const defaults = getDefaults();
let container = $state<HTMLElement>();

$effect(() => {
  const element = container;
  const isReady = defaults.ready;
  const guard = { policy, generation, isActive: () => isReady };
  if (element) return untrack(() => guardContent(getRuntime().engine, element, guard));
});
</script>

<!-- Svelte keeps removed content on the page until its transitions end, but the guard hides it at once. -->
<div bind:this={container} style:display="contents">
  {@render children?.()}
</div>
