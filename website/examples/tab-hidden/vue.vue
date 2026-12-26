<script setup lang="ts">
import { Lock, LockConfig } from "unlockkit/vue";
</script>

<template>
  <LockConfig lock-on-hide>
    <h1>Messages</h1>
    <Lock>
      <p>Kabir: the door code is 4471</p>
    </Lock>
  </LockConfig>
</template>
