import { Component } from "@angular/core";
import { Lock, provideLock } from "@unlockkit/angular";

@Component({
  selector: "app-root",
  imports: [Lock],
  template: `
    <h1>Payroll</h1>
    <p *lock>Net pay: €4,120</p>
  `,
})
export class App {}

// Pass this to bootstrapApplication(App, appConfig).
export const appConfig = {
  providers: [provideLock({ after: "2m" })],
};
