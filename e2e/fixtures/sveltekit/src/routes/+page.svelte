<script>
import { UnlockError as CoreError } from "unlockkit";
import { confirm, Lock, UnlockError, useLock } from "unlockkit/svelte";
import Balance from "./Balance.svelte";

const lock = useLock();
let answer = $state();
</script>

<main>
  <h1>Accounts</h1>
  <output aria-label="Status">{lock.status}</output>
  <output aria-label="Same package">{UnlockError === CoreError}</output>
  <button type="button" onclick={lock.lock}>Lock now</button>
  <button type="button" onclick={async () => (answer = await confirm("Send 50 euros?"))}>Pay</button>
  <output aria-label="Answer">{answer}</output>
  <Lock><Balance /></Lock>
  <Lock keepMounted><label>Note <input /></label></Lock>
</main>
