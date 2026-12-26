<script lang="ts">
import type { Snippet } from "svelte";
import type { ConfirmRequest } from "../shared.ts";

interface Props {
  readonly screen: Snippet<[ConfirmRequest]>;
  readonly request: ConfirmRequest;
}

const { screen, request }: Props = $props();
</script>

{@render screen(request)}
