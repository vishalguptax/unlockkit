<script lang="ts">
import { Lock } from "unlockkit/svelte";
</script>

<dl>
  <dt>Account</dt>
  <dd>Savings</dd>
  <dt>Balance</dt>
  <dd>
    <Lock>
      ₹2,84,650
      {#snippet screen({ status, canRecover, setup, unlock, recover })}
        {#if status !== "unsupported"}
          <button
            type="button"
            disabled={status === "verifying"}
            onclick={status === "setup" ? setup : unlock}
          >
            Show balance
          </button>
        {/if}
        {#if canRecover && recover}
          <button type="button" onclick={recover}>Sign in again</button>
        {/if}
      {/snippet}
    </Lock>
  </dd>
</dl>
