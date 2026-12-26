import { Component } from "@angular/core";
import { Lock, provideLock } from "@unlockkit/angular";

@Component({
  selector: "app-root",
  imports: [Lock],
  template: `
    <h1>Payroll</h1>
    <p *lock>Net pay: ₹84,500</p>
  `,
})
export class App {}

// Pass this to bootstrapApplication(App, appConfig).
export const appConfig = {
  providers: [provideLock({ after: "2m" })],
};
