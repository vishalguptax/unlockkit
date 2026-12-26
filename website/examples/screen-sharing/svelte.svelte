<script lang="ts">
import { Lock, useLock } from "unlockkit/svelte";

const screen = useLock();

function onKeyDown(event: KeyboardEvent) {
  if (!event.ctrlKey || !event.shiftKey || event.key.toLowerCase() !== "l") return;
  event.preventDefault();
  screen.lock();
}
</script>

<svelte:window onkeydown={onKeyDown} />

<h1>Revenue this month</h1>
<Lock>
  <p>₹42,60,000</p>
</Lock>
<button
  type="button"
  aria-keyshortcuts="Control+Shift+L"
  disabled={screen.isLocked}
  onclick={screen.lock}
>
  Hide numbers
</button>
