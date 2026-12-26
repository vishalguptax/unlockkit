export const samples = [
  {
    name: "React",
    code: `import { Lock } from "unlockkit/react";

<Lock after="5m">
  <Balance />
</Lock>`,
  },
  {
    name: "Vue",
    code: `<script setup>
import { Lock } from "unlockkit/vue";
</script>

<template>
  <Lock after="5m"><Balance /></Lock>
</template>`,
  },
  {
    name: "Svelte",
    code: `<script>
  import { Lock } from "unlockkit/svelte";
</script>

<Lock after="5m">
  <Balance />
</Lock>`,
  },
  {
    name: "Angular",
    code: `import { Lock } from "@unlockkit/angular";

@Component({
  imports: [Lock, Balance],
  template: \`<app-balance *lock="'5m'" />\`,
})`,
  },
];
