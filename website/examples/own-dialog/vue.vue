<script setup lang="ts">
import { useLock } from "unlockkit/vue";
import { ref } from "vue";

const { verify } = useLock();
const dialog = ref<HTMLDialogElement>();
const error = ref("");
const message = ref("");

function open() {
  error.value = "";
  message.value = "";
  dialog.value?.showModal();
}

function showError() {
  error.value = "Not verified. Try again.";
}

async function deleteProject() {
  error.value = "";
  const isVerified = await verify({ onError: showError });
  // The user may have closed the dialog while the device was asking.
  if (!isVerified || !dialog.value?.open) return;
  dialog.value.close();
  message.value = "Project deleted";
}
</script>

<template>
  <button type="button" @click="open">Delete project</button>
  <p role="status">{{ message }}</p>

  <dialog ref="dialog" aria-labelledby="delete-title">
    <h2 id="delete-title">Delete this project?</h2>
    <p>Your device asks for your face, fingerprint or PIN.</p>
    <p role="status">{{ error }}</p>
    <button type="button" @click="dialog?.close()">Keep it</button>
    <button type="button" @click="deleteProject">Delete</button>
  </dialog>
</template>
