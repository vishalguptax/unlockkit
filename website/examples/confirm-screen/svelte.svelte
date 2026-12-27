<script lang="ts">
import { type ConfirmRequest, confirm, LockConfig } from "unlockkit/svelte";

let message = $state("");

async function deleteProject() {
  if (!(await confirm("Delete this project?", { actionLabel: "Delete" }))) return;
  message = "Project deleted";
}
</script>

<LockConfig>
  <button type="button" onclick={deleteProject}>Delete project</button>
  <p role="status">{message}</p>

  {#snippet confirmScreen(request: ConfirmRequest)}
    <h2>{request.message}</h2>
    <p>This cannot be undone.</p>
    <button type="button" onclick={request.cancel}>Go back</button>
    <button type="button" onclick={request.approve}>
      {request.needsSetup ? "Set up and continue" : (request.actionLabel ?? "Continue")}
    </button>
  {/snippet}
</LockConfig>
