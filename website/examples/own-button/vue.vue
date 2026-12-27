<script setup lang="ts">
import { useLock } from "unlockkit/vue";
import { ref } from "vue";

const { verify } = useLock();
const message = ref("");

function showError() {
  message.value = "Not verified. Try again.";
}

async function pay() {
  message.value = "";
  if (await verify({ onError: showError })) message.value = "₹500 paid to Priya";
}
</script>

<template>
  <button type="button" @click="pay">Pay Priya ₹500</button>
  <p role="status">{{ message }}</p>
</template>
