import { Component, signal } from "@angular/core";
import { Lock, provideLock } from "@unlockkit/angular";

@Component({
  selector: "app-payroll-page",
  imports: [Lock],
  template: `
    <section *lock>
      <h1>Payroll</h1>
      <p>Net pay: ₹84,500</p>
    </section>
  `,
})
class PayrollPage {}

@Component({
  selector: "app-root",
  imports: [PayrollPage],
  template: `
    <nav>
      <button type="button" (click)="route.set('home')">Home</button>
      <button type="button" (click)="route.set('payroll')">Payroll</button>
    </nav>
    @if (route() === "payroll") {
      <app-payroll-page />
    } @else {
      <h1>Welcome back</h1>
    }
  `,
})
export class App {
  // Your router does this part.
  protected readonly route = signal("home");
}

// Pass this to bootstrapApplication(App, appConfig).
export const appConfig = {
  providers: [provideLock({ after: "5m" })],
};
