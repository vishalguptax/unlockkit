import { Component, signal } from "@angular/core";
import { injectConfirm, injectLock, Lock, provideLock } from "@unlockkit/angular";

@Component({
  selector: "app-root",
  imports: [Lock],
  template: `
    <h1>Payroll</h1>
    <p>Lock status: {{ payroll.status() }}</p>
    <p *lock>Priya's net pay: ₹84,500</p>
    <button type="button" (click)="payroll.lock()" [disabled]="payroll.isLocked()">
      Hide payroll
    </button>
    <button type="button" (click)="pay()">Pay Priya</button>
    <p role="status">{{ message() }}</p>
  `,
})
export class App {
  protected readonly payroll = injectLock();
  protected readonly message = signal("");
  private readonly confirm = injectConfirm();

  protected async pay(): Promise<void> {
    const isConfirmed = await this.confirm("Pay ₹84,500 to Priya?", { actionLabel: "Pay" });
    this.message.set(isConfirmed ? "Payment sent" : "Nothing was paid");
  }
}

// Pass this to bootstrapApplication(App, appConfig).
export const appConfig = {
  providers: [
    provideLock({
      appName: "Banyan",
      after: "2m",
      onRecover: () => window.location.assign("/login"),
    }),
  ],
};
