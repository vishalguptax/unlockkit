<script setup lang="ts">
import { LockConfig, useConfirm } from "unlockkit/vue";
import { ref } from "vue";

const confirm = useConfirm();
const message = ref("");

async function deleteProject() {
  if (!(await confirm("Delete this project?", { actionLabel: "Delete" }))) return;
  message.value = "Project deleted";
}
</script>

<template>
  <LockConfig>
    <button type="button" @click="deleteProject">Delete project</button>
    <p role="status">{{ message }}</p>

    <template #confirmScreen="request">
      <h2>{{ request.message }}</h2>
      <p>This cannot be undone.</p>
      <button type="button" @click="request.cancel">Go back</button>
      <button type="button" @click="request.approve">
        {{ request.needsSetup ? "Set up and continue" : (request.actionLabel ?? "Continue") }}
      </button>
    </template>
  </LockConfig>
</template>
