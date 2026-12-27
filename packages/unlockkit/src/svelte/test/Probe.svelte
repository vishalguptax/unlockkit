<script lang="ts">
import { type UseLockResult, useLock } from "../lib/index.ts";

const { onLock }: { readonly onLock: (lock: UseLockResult) => void } = $props();
const lock = useLock();
// The object itself is handed over, so the test always reads the current status.
$effect.pre(() => onLock(lock));
</script>
