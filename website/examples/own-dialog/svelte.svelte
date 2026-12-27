<script lang="ts">
import { useLock } from "unlockkit/svelte";

const lock = useLock();
let dialog: HTMLDialogElement;
let error = $state("");
let message = $state("");

function open() {
  error = "";
  message = "";
  dialog.showModal();
}

function showError() {
  error = "Not verified. Try again.";
}

async function deleteProject() {
  error = "";
  const isVerified = await lock.verify({ onError: showError });
  // The user may have closed the dialog while the device was asking.
  if (!isVerified || !dialog.open) return;
  dialog.close();
  message = "Project deleted";
}
</script>

<button type="button" onclick={open}>Delete project</button>
<p role="status">{message}</p>

<dialog bind:this={dialog} aria-labelledby="delete-title">
  <h2 id="delete-title">Delete this project?</h2>
  <p>Your device asks for your face, fingerprint or PIN.</p>
  <p role="status">{error}</p>
  <button type="button" onclick={() => dialog.close()}>Keep it</button>
  <button type="button" onclick={deleteProject}>Delete</button>
</dialog>
