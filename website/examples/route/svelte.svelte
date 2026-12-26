<script lang="ts">
import { Lock, LockConfig } from "unlockkit/svelte";

// Your router does this part.
let route = $state("home");
</script>

<LockConfig after="5m">
  <nav>
    <button type="button" onclick={() => (route = "home")}>Home</button>
    <button type="button" onclick={() => (route = "payroll")}>Payroll</button>
  </nav>
  {#if route === "payroll"}
    <Lock>
      <h1>Payroll</h1>
      <p>Net pay: ₹84,500</p>
    </Lock>
  {:else}
    <h1>Welcome back</h1>
  {/if}
</LockConfig>
