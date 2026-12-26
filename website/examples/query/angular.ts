import { Component } from "@angular/core";
import { injectQuery, provideTanStackQuery, QueryClient } from "@tanstack/angular-query";
import { Lock } from "@unlockkit/angular";
import { loadSalary } from "./api.ts";

@Component({
  selector: "app-salary",
  template: `<p>{{ salary.data() ? "Net pay: " + salary.data() : "Loading your salary" }}</p>`,
})
class Salary {
  protected readonly salary = injectQuery(() => ({
    queryKey: ["salary"],
    queryFn: loadSalary,
    gcTime: 0, // forget the data when the lock closes
  }));
}

@Component({
  selector: "app-root",
  imports: [Lock, Salary],
  template: `
    <h1>Payroll</h1>
    <app-salary *lock />
  `,
})
export class App {}

export const appConfig = {
  providers: [provideTanStackQuery(() => new QueryClient())],
};
