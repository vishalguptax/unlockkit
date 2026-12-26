<script lang="ts">
import { Lock, LockConfig } from "unlockkit/svelte";
</script>

<LockConfig after="2m">
  <h1>Payroll</h1>
  <Lock>
    <p>Net pay: €4,120</p>
  </Lock>
</LockConfig>
