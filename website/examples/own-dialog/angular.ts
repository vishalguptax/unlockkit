import { Component, signal } from "@angular/core";
import { injectLock } from "@unlockkit/angular";

@Component({
  selector: "app-root",
  template: `
    <button type="button" (click)="open(dialog)">Delete project</button>
    <p role="status">{{ message() }}</p>

    <dialog #dialog aria-labelledby="delete-title">
      <h2 id="delete-title">Delete this project?</h2>
      <p>Your device asks for your face, fingerprint or PIN.</p>
      <p role="status">{{ error() }}</p>
      <button type="button" (click)="dialog.close()">Keep it</button>
      <button type="button" (click)="deleteProject(dialog)">Delete</button>
    </dialog>
  `,
})
export class App {
  private readonly lock = injectLock();
  protected readonly error = signal("");
  protected readonly message = signal("");

  protected open(dialog: HTMLDialogElement): void {
    this.error.set("");
    this.message.set("");
    dialog.showModal();
  }

  protected async deleteProject(dialog: HTMLDialogElement): Promise<void> {
    this.error.set("");
    const isVerified = await this.lock.verify({
      onError: () => this.error.set("Not verified. Try again."),
    });
    // The user may have closed the dialog while the device was asking.
    if (!isVerified || !dialog.open) return;
    dialog.close();
    this.message.set("Project deleted");
  }
}
