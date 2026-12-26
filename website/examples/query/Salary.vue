<script setup lang="ts">
import { useQuery } from "@tanstack/vue-query";
import { loadSalary } from "./api.ts";

const { data } = useQuery({
  queryKey: ["salary"],
  queryFn: loadSalary,
  gcTime: 0, // forget the data when the lock closes
});
</script>

<template>
  <p>{{ data ? `Net pay: ${data}` : "Loading your salary" }}</p>
</template>
