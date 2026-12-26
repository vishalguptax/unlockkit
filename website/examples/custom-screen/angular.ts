import { Component, computed, input } from "@angular/core";
import { Lock, provideLock, type ScreenState } from "@unlockkit/angular";

@Component({
  selector: "app-unlock-screen",
  styleUrl: "./screen.css",
  template: `
    @if (state(); as lock) {
      <section class="unlock" [attr.data-status]="lock.status">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="4" y="11" width="16" height="10" rx="3" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
        <h2>{{ title() }}</h2>
        <p role="status">{{ message() }}</p>
        @if (lock.status !== "unsupported") {
          <button
            type="button"
            [attr.aria-disabled]="lock.status === 'verifying'"
            (click)="start()"
          >
            {{ lock.status === "setup" ? "Set up" : "Unlock" }}
          </button>
        }
        @if (lock.canRecover && lock.recover) {
          <button type="button" class="unlock-recover" (click)="lock.recover()">
            Sign in another way
          </button>
        }
      </section>
    }
  `,
})
class UnlockScreen {
  readonly state = input<ScreenState>();

  protected readonly title = computed(() => {
    const status = this.state()?.status;
    if (status === "verifying") return "One moment";
    if (status === "unsupported") return "This device can't unlock here";
    return status === "setup" ? "Set up unlock" : "Welcome back";
  });

  protected readonly message = computed(() => {
    const state = this.state();
    if (state?.status === "verifying") return "Follow the prompt on your device.";
    if (state?.status === "unsupported") return "Sign in again to continue.";
    if (state?.error) return "That didn't work. Try again.";
    return "Use your face, fingerprint or device PIN.";
  });

  protected start(): void {
    const state = this.state();
    if (state?.status === "setup") state.setup();
    else if (state?.status === "locked") state.unlock();
  }
}

@Component({
  selector: "app-root",
  imports: [Lock],
  template: `
    <h1>Savings</h1>
    <p *lock>Balance: ₹2,84,650</p>
  `,
})
export class App {}

// Pass this to bootstrapApplication(App, appConfig).
export const appConfig = {
  providers: [
    provideLock({
      screen: UnlockScreen,
      onRecover: () => window.location.assign("/login"),
    }),
  ],
};
