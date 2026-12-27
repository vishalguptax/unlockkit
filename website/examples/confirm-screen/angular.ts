import { Component, input, signal } from "@angular/core";
import { type ConfirmRequest, injectConfirm, provideLock } from "@unlockkit/angular";

@Component({
  selector: "app-question",
  template: `
    @if (request(); as ask) {
      <h2>{{ ask.message }}</h2>
      <p>This cannot be undone.</p>
      <button type="button" (click)="ask.cancel()">Go back</button>
      <button type="button" (click)="ask.approve()">
        {{ ask.needsSetup ? "Set up and continue" : (ask.actionLabel ?? "Continue") }}
      </button>
    }
  `,
})
class Question {
  readonly request = input<ConfirmRequest>();
}

@Component({
  selector: "app-root",
  template: `
    <button type="button" (click)="deleteProject()">Delete project</button>
    <p role="status">{{ message() }}</p>
  `,
})
export class App {
  private readonly confirm = injectConfirm();
  protected readonly message = signal("");

  protected async deleteProject(): Promise<void> {
    if (!(await this.confirm("Delete this project?", { actionLabel: "Delete" }))) return;
    this.message.set("Project deleted");
  }
}

// Pass this to bootstrapApplication(App, appConfig).
export const appConfig = {
  providers: [provideLock({ confirmScreen: Question })],
};
