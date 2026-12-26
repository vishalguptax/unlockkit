<script setup lang="ts">
import { Lock, LockConfig, type ScreenState } from "unlockkit/vue";
import "./screen.css";

function describe({ status, error }: ScreenState) {
  if (status === "verifying") return ["One moment", "Follow the prompt on your device."];
  if (status === "unsupported") {
    return ["This device can't unlock here", "Sign in again to continue."];
  }
  return [
    status === "setup" ? "Set up unlock" : "Welcome back",
    error ? "That didn't work. Try again." : "Use your face, fingerprint or device PIN.",
  ];
}

function start({ status, setup, unlock }: ScreenState) {
  if (status === "setup") setup();
  else if (status === "locked") unlock();
}

const goToLogin = () => window.location.assign("/login");
</script>

<template>
  <LockConfig :on-recover="goToLogin">
    <template #screen="state">
      <section class="unlock" :data-status="state.status">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="4" y="11" width="16" height="10" rx="3" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
        <h2>{{ describe(state)[0] }}</h2>
        <p role="status">{{ describe(state)[1] }}</p>
        <button
          v-if="state.status !== 'unsupported'"
          type="button"
          :aria-disabled="state.status === 'verifying'"
          @click="start(state)"
        >
          {{ state.status === "setup" ? "Set up" : "Unlock" }}
        </button>
        <button
          v-if="state.canRecover && state.recover"
          type="button"
          class="unlock-recover"
          @click="state.recover()"
        >
          Sign in another way
        </button>
      </section>
    </template>

    <h1>Savings</h1>
    <Lock>
      <p>Balance: ₹2,84,650</p>
    </Lock>
  </LockConfig>
</template>
