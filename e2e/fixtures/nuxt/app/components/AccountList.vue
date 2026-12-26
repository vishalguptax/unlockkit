<script setup>
import { Lock, useConfirm, useLock } from "unlockkit/vue";
import { ref } from "vue";

const { status, lock } = useLock();
const confirm = useConfirm();
const answer = ref("");

async function pay() {
  answer.value = String(await confirm("Send 50 euros?"));
}
</script>

<template>
  <main>
    <h1>Accounts</h1>
    <output aria-label="Status">{{ status }}</output>
    <output aria-label="Answer">{{ answer }}</output>
    <button type="button" @click="lock">Lock now</button>
    <button type="button" @click="pay">Pay</button>
    <Lock>
      <p>Balance: {{ 1000 + 234 }}</p>
    </Lock>
    <Lock keep-mounted>
      <label>Note <input /></label>
      <template #screen="{ status: current }">
        <p>Note is {{ current }}</p>
      </template>
    </Lock>
  </main>
</template>
