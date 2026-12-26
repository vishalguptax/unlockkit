<script lang="ts">
import { fade } from "svelte/transition";
import { Lock, LockConfig } from "../lib/index.ts";

interface Props {
  readonly accountId: string;
  readonly onRender: (accountId: string) => string;
}

const { accountId, onRender }: Props = $props();
</script>

<LockConfig {accountId}>
  <Lock>
    <p transition:fade|global={{ duration: 60_000 }}>{onRender(accountId)}</p>
  </Lock>
</LockConfig>
