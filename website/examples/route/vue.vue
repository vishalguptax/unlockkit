<script setup lang="ts">
import { Lock, LockConfig } from "unlockkit/vue";
import { ref } from "vue";

// Your router does this part.
const route = ref("home");
</script>

<template>
  <LockConfig after="5m">
    <nav>
      <button type="button" @click="route = 'home'">Home</button>
      <button type="button" @click="route = 'payroll'">Payroll</button>
    </nav>
    <Lock v-if="route === 'payroll'">
      <h1>Payroll</h1>
      <p>Net pay: ₹84,500</p>
    </Lock>
    <h1 v-else>Welcome back</h1>
  </LockConfig>
</template>
