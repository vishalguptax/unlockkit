<script lang="ts">
import { Lock, LockConfig, useLock } from "unlockkit/svelte";

const unlock = useLock();
let needsLogin = $state(false);
let message = $state("");

// Replace this with your normal login request. Only your server can say who this is.
async function login(password: string): Promise<boolean> {
  return password === "demo";
}

function recover() {
  message = "";
  needsLogin = true;
}

async function submit(event: SubmitEvent) {
  event.preventDefault();
  const password = new FormData(event.target as HTMLFormElement).get("password");
  if (!(await login(String(password)))) {
    message = "Wrong password";
    return;
  }
  // A device that cannot unlock would only show the same screen again.
  if (unlock.status === "unsupported") unlock.markVerified();
  else unlock.reset();
  needsLogin = false;
}
</script>

<LockConfig onRecover={recover}>
  {#if needsLogin}
    <form onsubmit={submit}>
      <h1>Sign in again</h1>
      <label>
        Password <input name="password" type="password" autocomplete="current-password" />
      </label>
      <button type="submit">Sign in</button>
      <p role="status">{message}</p>
    </form>
  {:else}
    <Lock>
      <h1>Health record</h1>
      <p>Blood type: O negative</p>
    </Lock>
  {/if}
</LockConfig>
