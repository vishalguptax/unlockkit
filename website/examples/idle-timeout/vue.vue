<script setup lang="ts">
import { Lock, LockConfig } from "unlockkit/vue";
</script>

<template>
  <LockConfig after="2m">
    <h1>Payroll</h1>
    <Lock>
      <p>Net pay: ₹84,500</p>
    </Lock>
  </LockConfig>
</template>
