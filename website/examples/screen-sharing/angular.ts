import { Component } from "@angular/core";
import { injectLock, Lock } from "@unlockkit/angular";

@Component({
  selector: "app-root",
  imports: [Lock],
  host: { "(window:keydown)": "onKeyDown($event)" },
  template: `
    <h1>Revenue this month</h1>
    <p *lock>₹42,60,000</p>
    <button
      type="button"
      aria-keyshortcuts="Control+Shift+L"
      [disabled]="screen.isLocked()"
      (click)="screen.lock()"
    >
      Hide numbers
    </button>
  `,
})
export class App {
  protected readonly screen = injectLock();

  protected onKeyDown(event: KeyboardEvent): void {
    if (!event.ctrlKey || !event.shiftKey || event.key.toLowerCase() !== "l") return;
    event.preventDefault();
    this.screen.lock();
  }
}
