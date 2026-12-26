<script lang="ts">
import { Lock, LockConfig, useLock } from "unlockkit/svelte";

const asha = { id: "staff-1", name: "Asha", sales: "₹18,450" };
const irfan = { id: "staff-2", name: "Irfan", sales: "₹12,300" };

const { lock } = useLock();
let person = $state(asha);

function switchTo(next: typeof asha) {
  // Lock first, or the last person's session stays open for a while.
  lock();
  person = next;
}
</script>

<LockConfig accountId={person.id} after="30s" maxAge="10m">
  <nav>
    <button type="button" onclick={() => switchTo(asha)}>Asha</button>
    <button type="button" onclick={() => switchTo(irfan)}>Irfan</button>
    <button type="button" onclick={lock}>Lock till</button>
  </nav>
  <h1>Sales today: {person.name}</h1>
  <Lock>
    <p>{person.sales}</p>
  </Lock>
</LockConfig>
