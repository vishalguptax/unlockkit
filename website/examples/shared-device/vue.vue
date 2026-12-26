<script setup lang="ts">
import { Lock, LockConfig, useLock } from "unlockkit/vue";
import { ref } from "vue";

const asha = { id: "staff-1", name: "Asha", sales: "₹18,450" };
const irfan = { id: "staff-2", name: "Irfan", sales: "₹12,300" };

const { lock } = useLock();
const person = ref(asha);

function switchTo(next: typeof asha) {
  // Lock first, or the last person's session stays open for a while.
  lock();
  person.value = next;
}
</script>

<template>
  <LockConfig :account-id="person.id" after="30s" max-age="10m">
    <nav>
      <button type="button" @click="switchTo(asha)">Asha</button>
      <button type="button" @click="switchTo(irfan)">Irfan</button>
      <button type="button" @click="lock">Lock till</button>
    </nav>
    <h1>Sales today: {{ person.name }}</h1>
    <Lock>
      <p>{{ person.sales }}</p>
    </Lock>
  </LockConfig>
</template>
