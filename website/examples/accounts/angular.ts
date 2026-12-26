import { Component, Injectable, inject, signal } from "@angular/core";
import { injectLock, Lock, provideLock } from "@unlockkit/angular";

// In your app, the user comes from your login. Use your own ID, not an email address.
const users = [
  { id: "user-81", name: "Meera", note: "Ask for a raise in April" },
  { id: "user-94", name: "Rohan", note: "Surprise for Amma on Diwali" },
];

@Injectable({ providedIn: "root" })
class Session {
  readonly user = signal<(typeof users)[number] | null>(null);
}

@Component({
  selector: "app-root",
  imports: [Lock],
  template: `
    @if (user(); as current) {
      <h1>{{ current.name }}'s notes</h1>
      <p *lock>{{ current.note }}</p>
      <button type="button" (click)="logOut()">Log out</button>
    } @else {
      <h1>Who is signing in?</h1>
      <nav>
        @for (next of users; track next.id) {
          <button type="button" (click)="user.set(next)">{{ next.name }}</button>
        }
      </nav>
    }
  `,
})
export class App {
  protected readonly users = users;
  protected readonly user = inject(Session).user;
  private readonly lock = injectLock();

  protected logOut(): void {
    this.lock.lock();
    this.user.set(null);
  }
}

// Pass this to bootstrapApplication(App, appConfig).
export const appConfig = {
  providers: [provideLock(() => ({ accountId: inject(Session).user()?.id }))],
};
