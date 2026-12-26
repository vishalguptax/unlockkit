import { Component, Injectable, inject, signal } from "@angular/core";
import { injectLock, Lock, provideLock } from "@unlockkit/angular";

const asha = { id: "staff-1", name: "Asha", sales: "₹18,450" };
const irfan = { id: "staff-2", name: "Irfan", sales: "₹12,300" };

@Injectable({ providedIn: "root" })
class Till {
  readonly person = signal(asha);
}

@Component({
  selector: "app-root",
  imports: [Lock],
  template: `
    <nav>
      <button type="button" (click)="switchTo(asha)">Asha</button>
      <button type="button" (click)="switchTo(irfan)">Irfan</button>
      <button type="button" (click)="lock()">Lock till</button>
    </nav>
    <h1>Sales today: {{ person().name }}</h1>
    <p *lock>{{ person().sales }}</p>
  `,
})
export class App {
  protected readonly asha = asha;
  protected readonly irfan = irfan;
  protected readonly person = inject(Till).person;
  protected readonly lock = injectLock().lock;

  protected switchTo(next: typeof asha): void {
    // Lock first, or the last person's session stays open for a while.
    this.lock();
    this.person.set(next);
  }
}

// Pass this to bootstrapApplication(App, appConfig).
export const appConfig = {
  providers: [
    provideLock(() => ({ accountId: inject(Till).person().id, after: "30s", maxAge: "10m" })),
  ],
};
