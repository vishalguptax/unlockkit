import { Component, inject, PLATFORM_ID, signal } from "@angular/core";
import { injectConfirm, injectLock, Lock } from "@unlockkit/angular";

@Component({ selector: "app-balance", template: "<p>Balance: 1234</p>" })
class Balance {}

@Component({
  selector: "app-root",
  imports: [Balance, Lock],
  template: `
    <h1>Accounts</h1>
    <output aria-label="Status">{{ lock.status() }}</output>
    <button type="button" (click)="lock.lock()">Lock now</button>
    <button type="button" (click)="pay()">Pay</button>
    <output aria-label="Answer">{{ answer() }}</output>
    <button type="button" (click)="showReact()">Show React</button>
    <div id="react"></div>
    <app-balance *lock="'5m'; maxAge: '1h'" />
    <ng-template #noteScreen let-screen><p>Note is {{ screen.status }}</p></ng-template>
    <label *lock="undefined; keepMounted: true; screen: noteScreen">Note <input /></label>
  `,
})
export class App {
  protected readonly lock = injectLock();
  protected readonly answer = signal("");
  private readonly confirm = injectConfirm();
  private readonly isBrowser = inject(PLATFORM_ID) === "browser";

  protected async pay(): Promise<void> {
    this.answer.set(String(await this.confirm("Pay?")));
  }

  /** Adds a lock from the React adapter, to show that both packages share one lock. */
  protected async showReact(): Promise<void> {
    const container = this.isBrowser && document.querySelector("#react");
    if (container) (await import("./react-lock.ts")).render(container);
  }
}
