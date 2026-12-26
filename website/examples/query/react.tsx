import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Lock } from "unlockkit/react";
import { loadSalary } from "./api.ts";

const queryClient = new QueryClient();

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <h1>Payroll</h1>
      <Lock>
        <Salary />
      </Lock>
    </QueryClientProvider>
  );
}

function Salary() {
  const { data } = useQuery({
    queryKey: ["salary"],
    queryFn: loadSalary,
    gcTime: 0, // forget the data when the lock closes
  });
  return <p>{data ? `Net pay: ${data}` : "Loading your salary"}</p>;
}
