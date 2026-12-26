<script lang="ts">
import { Lock, LockConfig } from "unlockkit/svelte";

const goToLogin = () => window.location.assign("/login");
</script>

<LockConfig appName="Banyan Mail" after="5m" onRecover={goToLogin}>
  <Lock page>
    <main>
      <h1>Inbox</h1>
      <p>Dr. Rao: your test results</p>
    </main>
  </Lock>
</LockConfig>
