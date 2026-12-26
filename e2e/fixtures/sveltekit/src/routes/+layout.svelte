<script>
import { LockConfig } from "unlockkit/svelte";

const { children } = $props();
let recovering = $state(false);
</script>

{#snippet confirmScreen({ message, approve, cancel })}
  <p>{message}</p>
  <button type="button" onclick={approve}>Send it</button>
  <button type="button" onclick={cancel}>Not now</button>
{/snippet}

<LockConfig after="1m" appName="Fixture" onRecover={() => (recovering = true)} {confirmScreen}>
  {@render children()}
</LockConfig>
{#if recovering}<p>Log in again</p>{/if}
