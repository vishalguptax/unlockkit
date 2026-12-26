<script lang="ts">
import { Lock, LockConfig, useLock } from "unlockkit/svelte";

// In your app, the user comes from your login. Use your own ID, not an email address.
const users = [
  { id: "user-81", name: "Meera", note: "Ask for a raise in April" },
  { id: "user-94", name: "Rohan", note: "Surprise for Amma on Diwali" },
];

const { lock } = useLock();
let user = $state<(typeof users)[number] | null>(null);

function logOut() {
  lock();
  user = null;
}
</script>

{#if user}
  <LockConfig accountId={user.id}>
    <h1>{user.name}'s notes</h1>
    <Lock>
      <p>{user.note}</p>
    </Lock>
    <button type="button" onclick={logOut}>Log out</button>
  </LockConfig>
{:else}
  <h1>Who is signing in?</h1>
  <nav>
    {#each users as next (next.id)}
      <button type="button" onclick={() => (user = next)}>{next.name}</button>
    {/each}
  </nav>
{/if}
