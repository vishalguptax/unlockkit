<script lang="ts">
import { confirm, Lock, LockConfig, useLock } from "unlockkit/svelte";

const payroll = useLock();
let message = $state("");

async function pay() {
  const isConfirmed = await confirm("Pay ₹84,500 to Priya?", { actionLabel: "Pay" });
  message = isConfirmed ? "Payment sent" : "Nothing was paid";
}

const goToLogin = () => window.location.assign("/login");
</script>

<LockConfig appName="Banyan" after="2m" onRecover={goToLogin}>
  <h1>Payroll</h1>
  <p>Lock status: {payroll.status}</p>
  <Lock>
    <p>Priya's net pay: ₹84,500</p>
  </Lock>
  <button type="button" onclick={payroll.lock} disabled={payroll.isLocked}>Hide payroll</button>
  <button type="button" onclick={pay}>Pay Priya</button>
  <p role="status">{message}</p>
</LockConfig>
