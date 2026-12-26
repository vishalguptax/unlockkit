<script setup lang="ts">
import { Lock, LockConfig, useLock } from "unlockkit/vue";
import { ref } from "vue";

const { status, reset, markVerified } = useLock();
const needsLogin = ref(false);
const message = ref("");

// Replace this with your normal login request. Only your server can say who this is.
async function login(password: string): Promise<boolean> {
  return password === "demo";
}

function recover() {
  message.value = "";
  needsLogin.value = true;
}

async function submit(event: Event) {
  const password = new FormData(event.target as HTMLFormElement).get("password");
  if (!(await login(String(password)))) {
    message.value = "Wrong password";
    return;
  }
  // A device that cannot unlock would only show the same screen again.
  if (status.value === "unsupported") markVerified();
  else reset();
  needsLogin.value = false;
}
</script>

<template>
  <LockConfig :on-recover="recover">
    <form v-if="needsLogin" @submit.prevent="submit">
      <h1>Sign in again</h1>
      <label>
        Password <input name="password" type="password" autocomplete="current-password" />
      </label>
      <button type="submit">Sign in</button>
      <p role="status">{{ message }}</p>
    </form>
    <Lock v-else>
      <h1>Health record</h1>
      <p>Blood type: O negative</p>
    </Lock>
  </LockConfig>
</template>
