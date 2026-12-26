<script lang="ts">
import { useLock } from "../lib/index.ts";

const lock = useLock();
</script>

<i>{lock.status}</i>
