import { Component, Injectable, inject, signal } from "@angular/core";
import { injectLock, Lock, provideLock } from "@unlockkit/angular";

@Injectable({ providedIn: "root" })
class Session {
  readonly needsLogin = signal(false);

  // Replace this with your normal login request. Only your server can say who this is.
  async login(password: string): Promise<boolean> {
    return password === "demo";
  }
}

@Component({
  selector: "app-root",
  imports: [Lock],
  template: `
    @if (session.needsLogin()) {
      <form (submit)="submit($event)">
        <h1>Sign in again</h1>
        <label>
          Password <input name="password" type="password" autocomplete="current-password" />
        </label>
        <button type="submit">Sign in</button>
        <p role="status">{{ message() }}</p>
      </form>
    } @else {
      <section *lock>
        <h1>Health record</h1>
        <p>Blood type: O negative</p>
      </section>
    }
  `,
})
export class App {
  protected readonly session = inject(Session);
  protected readonly message = signal("");
  private readonly lock = injectLock();

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    const password = new FormData(event.target as HTMLFormElement).get("password");
    if (!(await this.session.login(String(password)))) {
      this.message.set("Wrong password");
      return;
    }
    // A device that cannot unlock would only show the same screen again.
    if (this.lock.status() === "unsupported") this.lock.markVerified();
    else this.lock.reset();
    this.message.set("");
    this.session.needsLogin.set(false);
  }
}

// Pass this to bootstrapApplication(App, appConfig).
export const appConfig = {
  providers: [
    provideLock(() => {
      const session = inject(Session);
      return { onRecover: () => session.needsLogin.set(true) };
    }),
  ],
};
