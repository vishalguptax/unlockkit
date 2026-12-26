<script lang="ts">
import { createQuery } from "@tanstack/svelte-query";
import { loadSalary } from "./api.ts";

const salary = createQuery(() => ({
  queryKey: ["salary"],
  queryFn: loadSalary,
  gcTime: 0, // forget the data when the lock closes
}));
</script>

<p>{salary.data ? `Net pay: ${salary.data}` : "Loading your salary"}</p>
