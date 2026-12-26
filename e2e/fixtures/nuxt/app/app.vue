<script setup>
import { LockConfig } from "unlockkit/vue";
import { ref } from "vue";

const loggedOut = ref(false);
</script>

<template>
  <LockConfig after="1m" app-name="Fixture" @recover="loggedOut = true">
    <p v-if="loggedOut">Log in again</p>
    <AccountList />
  </LockConfig>
</template>
