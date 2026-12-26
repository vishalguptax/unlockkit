<script setup lang="ts">
import { Lock, useLock } from "unlockkit/vue";
import { onMounted, onUnmounted } from "vue";

const { isLocked, lock } = useLock();

function onKeyDown(event: KeyboardEvent) {
  if (!event.ctrlKey || !event.shiftKey || event.key.toLowerCase() !== "l") return;
  event.preventDefault();
  lock();
}
onMounted(() => window.addEventListener("keydown", onKeyDown));
onUnmounted(() => window.removeEventListener("keydown", onKeyDown));
</script>

<template>
  <h1>Revenue this month</h1>
  <Lock>
    <p>₹42,60,000</p>
  </Lock>
  <button type="button" aria-keyshortcuts="Control+Shift+L" :disabled="isLocked" @click="lock">
    Hide numbers
  </button>
</template>
