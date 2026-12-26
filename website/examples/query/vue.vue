<script setup lang="ts">
import { QueryClient, VUE_QUERY_CLIENT } from "@tanstack/vue-query";
import { Lock } from "unlockkit/vue";
import { provide } from "vue";
import Salary from "./Salary.vue";

// In your app: app.use(VueQueryPlugin) in main.ts does this.
provide(VUE_QUERY_CLIENT, new QueryClient());
</script>

<template>
  <h1>Payroll</h1>
  <Lock>
    <Salary />
  </Lock>
</template>
