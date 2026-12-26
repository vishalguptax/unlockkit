<script lang="ts">
import { Lock, LockConfig } from "../lib/index.ts";
import SignOutPage from "./SignOutPage.svelte";
</script>

<LockConfig accountId="b">
  <SignOutPage />
  <Lock><input data-content="0" /></Lock>
</LockConfig>
