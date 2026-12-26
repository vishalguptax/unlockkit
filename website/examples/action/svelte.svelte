<script lang="ts">
import { confirm } from "unlockkit/svelte";

let message = $state("");

async function deleteProject() {
  if (!(await confirm("Delete this project?", { actionLabel: "Delete" }))) return;
  message = "Project deleted";
}
</script>

<button type="button" onclick={deleteProject}>Delete project</button>
<p role="status">{message}</p>
