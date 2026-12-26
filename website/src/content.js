export const samples = [
  {
    name: "React",
    code: `import { Lock } from "unlockkit/react";

<Lock after="5m">
  <Payslip />
</Lock>`,
  },
  {
    name: "Vue",
    code: `<script setup>
import { Lock } from "unlockkit/vue";
</script>

<template>
  <Lock after="5m">
    <Payslip />
  </Lock>
</template>`,
  },
  {
    name: "Svelte",
    code: `<script>
  import { Lock } from "unlockkit/svelte";
</script>

<Lock after="5m">
  <Payslip />
</Lock>`,
  },
  {
    name: "Angular",
    code: `import { Lock } from "@unlockkit/angular";

@Component({
  imports: [Lock],
  template: \`<app-payslip *lock="'5m'" />\`,
})`,
  },
];

/** `part` is the piece of the mock app that the lock moves to. */
export const steps = [
  {
    part: "number",
    title: "One number",
    text: "Share your screen in a meeting without sharing your balance.",
    code: `<Lock>\n  <Balance />\n</Lock>`,
  },
  {
    part: "section",
    title: "One section",
    text: "Salaries, patient notes, API keys. The rest of the page stays usable.",
    code: `<Lock>\n  <Payouts />\n</Lock>`,
  },
  {
    part: "page",
    title: "One route",
    text: "Put it inside any route, with any router. Everyone can open Home. Billing asks first.",
    code: `// app/billing/layout.tsx\n<Lock>{children}</Lock>`,
  },
  {
    part: "app",
    title: "The whole app",
    text: "A real lock screen, like the one on a phone. For the tablet at reception, or the laptop at home.",
    code: `<Lock page>\n  <App />\n</Lock>`,
  },
  {
    part: "action",
    title: "One function",
    text: "Nothing is hidden. The function just refuses to run until the right person says yes.",
    code: `if (await confirm("Delete Tidepool?")) {\n  deleteProject();\n}`,
  },
  {
    part: "page",
    title: "Or just wait",
    text: "Two minutes without a touch and it shuts, in every open tab. Or the second they switch tabs. You pick.",
    code: `<LockConfig after="2m" lockOnHide>`,
  },
];

export const secrets = [
  ["Offer letter", "$184,000 and a start date"],
  ["Message from Mum", "Don't tell your sister yet"],
  ["API key", "sk_live_9fQ2…x81"],
  ["Lab results", "Iron is low again"],
  ["Diary, Tuesday", "I think I want to quit"],
  ["Surprise party", "Saturday at 7, act normal"],
  ["Bank balance", "$12.40 until Friday"],
  ["Search history", "is it normal to talk to plants"],
  ["Performance review", "Needs to reply faster"],
  ["Shopping list", "Ring, size 6. Champagne"],
  ["Wi-Fi password", "correcthorse99"],
  ["Draft email", "Dear landlord, about the wall"],
];
