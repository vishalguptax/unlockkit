<script lang="ts">
import { onMount } from "svelte";
import type { AppSpec } from "../../../test/adapter-behaviour.ts";

interface Props {
  readonly index: number;
  readonly onContent: AppSpec["onContent"];
}

const { index, onContent }: Props = $props();

onMount(() => {
  const created = index;
  onContent("created", created);
  return () => onContent("destroyed", created);
});
</script>

<input data-content={index} />
