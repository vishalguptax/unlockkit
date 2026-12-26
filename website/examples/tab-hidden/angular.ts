import { Component } from "@angular/core";
import { Lock, provideLock } from "@unlockkit/angular";

@Component({
  selector: "app-root",
  imports: [Lock],
  template: `
    <h1>Messages</h1>
    <p *lock>Kabir: the door code is 4471</p>
  `,
})
export class App {}

// Pass this to bootstrapApplication(App, appConfig).
export const appConfig = {
  providers: [provideLock({ lockOnHide: true })],
};
