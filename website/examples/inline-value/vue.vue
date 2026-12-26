<script setup lang="ts">
import { Lock } from "unlockkit/vue";
</script>

<template>
  <dl>
    <dt>Account</dt>
    <dd>Savings</dd>
    <dt>Balance</dt>
    <dd>
      <Lock>
        ₹2,84,650
        <template #screen="{ status, canRecover, setup, unlock, recover }">
          <button
            v-if="status !== 'unsupported'"
            type="button"
            :disabled="status === 'verifying'"
            @click="status === 'setup' ? setup() : unlock()"
          >
            Show balance
          </button>
          <button v-if="canRecover && recover" type="button" @click="recover()">
            Sign in again
          </button>
        </template>
      </Lock>
    </dd>
  </dl>
</template>
