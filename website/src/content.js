export const samples = [
  {
    name: "React",
    code: `import { Lock, useConfirm } from "unlockkit/react";

<Lock after="5m">
  <SalaryDetails />
</Lock>

// Ask before an action
const confirm = useConfirm();

if (await confirm("Delete account?")) {
  await deleteAccount();
}`,
  },
  {
    name: "Vue",
    code: `<script setup>
import { Lock, useConfirm } from "unlockkit/vue";

const confirm = useConfirm();
</script>

<template>
  <Lock after="5m">
    <SalaryDetails />
  </Lock>
</template>`,
  },
  {
    name: "Svelte",
    code: `<script>
  import { Lock, confirm } from "unlockkit/svelte";
</script>

<Lock after="5m">
  <SalaryDetails />
</Lock>`,
  },
  {
    name: "Angular",
    code: `import { Lock, provideLock } from "@unlockkit/angular";

// app.config.ts
providers: [provideLock({ after: "5m" })]

// In a component's template
<salary-details *lock />`,
  },
];

export const looks = [
  { name: "Built in", vars: {} },
  { name: "Your brand", vars: { "--uk-accent": "#1746ff", "--uk-radius": "24px" } },
  {
    name: "Night",
    vars: {
      "--uk-bg": "#0d1424",
      "--uk-fg": "#f2f6ff",
      "--uk-muted": "#a3b1c9",
      "--uk-accent": "#ffd166",
      "--uk-radius": "20px",
    },
  },
  {
    name: "Sharp",
    vars: {
      "--uk-bg": "#ffffff",
      "--uk-fg": "#111111",
      "--uk-muted": "#555555",
      "--uk-accent": "#e4002b",
      "--uk-radius": "0px",
    },
  },
];
