<script setup lang="ts">
import { Lock, LockConfig, useConfirm, useLock } from "unlockkit/vue";
import { ref } from "vue";

const { status, isLocked, lock } = useLock();
const confirm = useConfirm();
const message = ref("");

async function pay() {
  const isConfirmed = await confirm("Pay ₹84,500 to Priya?", { actionLabel: "Pay" });
  message.value = isConfirmed ? "Payment sent" : "Nothing was paid";
}

const goToLogin = () => window.location.assign("/login");
</script>

<template>
  <LockConfig app-name="Banyan" after="2m" @recover="goToLogin">
    <h1>Payroll</h1>
    <p>Lock status: {{ status }}</p>
    <Lock>
      <p>Priya's net pay: ₹84,500</p>
    </Lock>
    <button type="button" :disabled="isLocked" @click="lock">Hide payroll</button>
    <button type="button" @click="pay">Pay Priya</button>
    <p role="status">{{ message }}</p>
  </LockConfig>
</template>
