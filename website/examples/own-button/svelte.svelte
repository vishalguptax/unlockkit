<script lang="ts">
import { useLock } from "unlockkit/svelte";

const lock = useLock();
let message = $state("");

function showError() {
  message = "Not verified. Try again.";
}

async function pay() {
  message = "";
  if (await lock.verify({ onError: showError })) message = "₹500 paid to Priya";
}
</script>

<button type="button" onclick={pay}>Pay Priya ₹500</button>
<p role="status">{message}</p>
