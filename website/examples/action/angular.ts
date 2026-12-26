import { Component, signal } from "@angular/core";
import { injectConfirm } from "@unlockkit/angular";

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
