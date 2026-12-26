import { Component } from "@angular/core";
import { Lock, provideLock } from "@unlockkit/angular";

@Component({
  selector: "app-root",
  imports: [Lock],
  template: `
    <main *lock="undefined; page: true">
      <h1>Inbox</h1>
      <p>Dr. Rao: your test results</p>
    </main>
  `,
})
export class App {}

// Pass this to bootstrapApplication(App, appConfig).
export const appConfig = {
  providers: [
    provideLock({
      appName: "Banyan Mail",
      after: "5m",
      onRecover: () => window.location.assign("/login"),
    }),
  ],
};
