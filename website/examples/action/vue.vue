<script setup lang="ts">
import { useConfirm } from "unlockkit/vue";
import { ref } from "vue";

const confirm = useConfirm();
const message = ref("");

async function deleteProject() {
  if (!(await confirm("Delete this project?", { actionLabel: "Delete" }))) return;
  message.value = "Project deleted";
}
</script>

<template>
  <button type="button" @click="deleteProject">Delete project</button>
  <p role="status">{{ message }}</p>
</template>
