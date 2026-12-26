<script lang="ts">
import { onMount } from "svelte";
import { useLock } from "../lib/index.ts";

const { lock } = useLock();
onMount(lock);
</script>
