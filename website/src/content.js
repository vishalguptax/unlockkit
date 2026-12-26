export const frameworks = ["React", "Vue", "Svelte", "Angular"];

/** One code sample per framework, in the order of `frameworks`. */
export const cases = [
  {
    title: "Part of a page",
    text: "A balance, a salary, an API key.",
    code: [
      `import { Lock } from "unlockkit/react";

<Lock>
  <Balance />
</Lock>`,
      `<script setup>
import { Lock } from "unlockkit/vue";
</script>

<template>
  <Lock><Balance /></Lock>
</template>`,
      `<script>
  import { Lock } from "unlockkit/svelte";
</script>

<Lock><Balance /></Lock>`,
      `import { Lock } from "@unlockkit/angular";

@Component({
  imports: [Lock, Balance],
  template: \`<app-balance *lock />\`,
})`,
    ],
  },
  {
    title: "A route",
    text: "Billing asks first. The rest stays open.",
    code: [
      `// app/billing/layout.tsx
import { Lock } from "unlockkit/react";

export default function Layout({ children }) {
  return <Lock>{children}</Lock>;
}`,
      `<!-- pages/billing.vue -->
<script setup>
import { Lock } from "unlockkit/vue";
</script>

<template>
  <Lock><Billing /></Lock>
</template>`,
      `<!-- routes/billing/+layout.svelte -->
<script>
  import { Lock } from "unlockkit/svelte";
  let { children } = $props();
</script>

<Lock>{@render children()}</Lock>`,
      `// billing.page.ts
import { Lock } from "@unlockkit/angular";

@Component({
  imports: [Lock, Billing],
  template: \`<app-billing *lock />\`,
})`,
    ],
  },
  {
    title: "The whole app",
    text: "A full lock screen, like on a phone.",
    code: [
      `import { Lock } from "unlockkit/react";

<Lock page>
  <App />
</Lock>`,
      `<script setup>
import { Lock } from "unlockkit/vue";
</script>

<template>
  <Lock page><Dashboard /></Lock>
</template>`,
      `<script>
  import { Lock } from "unlockkit/svelte";
</script>

<Lock page><Dashboard /></Lock>`,
      `import { Lock } from "@unlockkit/angular";

@Component({
  imports: [Lock, Dashboard],
  template: \`
    <app-dashboard *lock="undefined; page: true" />
  \`,
})`,
    ],
  },
  {
    title: "A function",
    text: "Runs only after the user confirms it is them.",
    code: [
      `import { useConfirm } from "unlockkit/react";

const confirm = useConfirm();

async function onDelete() {
  if (await confirm("Delete this project?")) {
    deleteProject();
  }
}`,
      `import { useConfirm } from "unlockkit/vue";

const confirm = useConfirm();

async function onDelete() {
  if (await confirm("Delete this project?")) {
    deleteProject();
  }
}`,
      `import { confirm } from "unlockkit/svelte";

async function onDelete() {
  if (await confirm("Delete this project?")) {
    deleteProject();
  }
}`,
      `import { injectConfirm } from "@unlockkit/angular";

confirm = injectConfirm();

async onDelete() {
  if (await this.confirm("Delete this project?")) {
    this.deleteProject();
  }
}`,
    ],
  },
  {
    title: "After a timeout",
    text: "After two idle minutes, or when the tab is hidden.",
    code: [
      `import { LockConfig } from "unlockkit/react";

<LockConfig after="2m" lockOnHide>
  <App />
</LockConfig>`,
      `<script setup>
import { LockConfig } from "unlockkit/vue";
</script>

<template>
  <LockConfig after="2m" lock-on-hide>
    <Dashboard />
  </LockConfig>
</template>`,
      `<script>
  import { LockConfig } from "unlockkit/svelte";
</script>

<LockConfig after="2m" lockOnHide>
  <Dashboard />
</LockConfig>`,
      `// app.config.ts
import { provideLock } from "@unlockkit/angular";

export const appConfig = {
  providers: [
    provideLock({ after: "2m", lockOnHide: true }),
  ],
};`,
    ],
  },
];
