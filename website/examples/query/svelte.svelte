<script lang="ts">
import { QueryClient, QueryClientProvider } from "@tanstack/svelte-query";
import { Lock } from "unlockkit/svelte";
import Salary from "./Salary.svelte";

const client = new QueryClient();
</script>

<QueryClientProvider {client}>
  <h1>Payroll</h1>
  <Lock>
    <Salary />
  </Lock>
</QueryClientProvider>
