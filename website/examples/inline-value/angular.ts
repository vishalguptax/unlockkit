import { Component } from "@angular/core";
import { Lock } from "@unlockkit/angular";

@Component({
  selector: "app-root",
  imports: [Lock],
  template: `
    <dl>
      <dt>Account</dt>
      <dd>Savings</dd>
      <dt>Balance</dt>
      <dd><span *lock="undefined; screen: show">₹2,84,650</span></dd>
    </dl>

    <ng-template #show let-lock>
      @if (lock.status !== "unsupported") {
        <button
          type="button"
          [disabled]="lock.status === 'verifying'"
          (click)="lock.status === 'setup' ? lock.setup() : lock.unlock()"
        >
          Show balance
        </button>
      }
      @if (lock.canRecover && lock.recover) {
        <button type="button" (click)="lock.recover()">Sign in again</button>
      }
    </ng-template>
  `,
})
export class App {}
