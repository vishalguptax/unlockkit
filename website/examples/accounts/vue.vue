<script setup lang="ts">
import { Lock, LockConfig, useLock } from "unlockkit/vue";
import { ref } from "vue";

// In your app, the user comes from your login. Use your own ID, not an email address.
const users = [
  { id: "user-81", name: "Meera", note: "Ask for a raise in April" },
  { id: "user-94", name: "Rohan", note: "Surprise for Amma on Diwali" },
];

const { lock } = useLock();
const user = ref<(typeof users)[number] | null>(null);

function logOut() {
  lock();
  user.value = null;
}
</script>

<template>
  <LockConfig v-if="user" :account-id="user.id">
    <h1>{{ user.name }}'s notes</h1>
    <Lock>
      <p>{{ user.note }}</p>
    </Lock>
    <button type="button" @click="logOut">Log out</button>
  </LockConfig>
  <template v-else>
    <h1>Who is signing in?</h1>
    <nav>
      <button v-for="next in users" :key="next.id" type="button" @click="user = next">
        {{ next.name }}
      </button>
    </nav>
  </template>
</template>
