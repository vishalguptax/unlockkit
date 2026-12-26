<script lang="ts">
import { Lock, useLock } from "../lib/index.ts";

const lock = useLock();
let wasOpen = false;
function check(status: string): string {
  if (status === "unlocked") wasOpen = true;
  else if (wasOpen) throw new Error("broken");
  return "";
}
</script>

{check(lock.status)}
<Lock><input data-content="0" /></Lock>
