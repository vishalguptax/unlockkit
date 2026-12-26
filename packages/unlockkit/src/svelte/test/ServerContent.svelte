<script lang="ts">
const { onContent }: { readonly onContent: () => void } = $props();
const report = () => onContent();
report();
</script>

<p>secret</p>
