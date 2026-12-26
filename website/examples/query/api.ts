/** Stands in for a request to your server. */
export async function loadSalary(): Promise<string> {
  await new Promise((resolve) => setTimeout(resolve, 900));
  return "₹84,500";
}
