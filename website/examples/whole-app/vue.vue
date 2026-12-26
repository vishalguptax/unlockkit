<script setup lang="ts">
import { Lock, LockConfig } from "unlockkit/vue";

const goToLogin = () => window.location.assign("/login");
</script>

<template>
  <LockConfig app-name="Banyan Mail" after="5m" :on-recover="goToLogin">
    <Lock page>
      <main>
        <h1>Inbox</h1>
        <p>Dr. Rao: your test results</p>
      </main>
    </Lock>
  </LockConfig>
</template>
