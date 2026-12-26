<script lang="ts">
import { Lock, LockConfig, type LockPolicy } from "../lib/index.ts";
import ServerContent from "./ServerContent.svelte";
import Status from "./Status.svelte";

interface Props {
  readonly setup: LockPolicy["setup"];
  readonly onContent: () => void;
}

const { setup, onContent }: Props = $props();
</script>

<LockConfig accountId="a" {setup}>
  <Status />
  <Lock><ServerContent {onContent} /></Lock>
  <Lock keepMounted><ServerContent {onContent} /></Lock>
</LockConfig>
