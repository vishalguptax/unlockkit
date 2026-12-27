import { Component, signal } from "@angular/core";
import { injectLock } from "@unlockkit/angular";

@Component({
  selector: "app-root",
  template: `
    <button type="button" (click)="pay()">Pay Priya ₹500</button>
    <p role="status">{{ message() }}</p>
  `,
})
export class App {
  private readonly lock = injectLock();
  protected readonly message = signal("");

  protected async pay(): Promise<void> {
    this.message.set("");
    const isVerified = await this.lock.verify({
      onError: () => this.message.set("Not verified. Try again."),
    });
    if (isVerified) this.message.set("₹500 paid to Priya");
  }
}
