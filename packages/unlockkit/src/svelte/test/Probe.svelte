<script lang="ts">
import { type LockStatus, useLock } from "../lib/index.ts";

const { onStatus }: { readonly onStatus: (getStatus: () => LockStatus) => void } = $props();
const lock = useLock();
// Only the function is handed over, so the test always reads the current status.
$effect.pre(() => onStatus(() => lock.status));
</script>
