import type { ConfirmRequest } from "../core/confirm.ts";
import { element, nextId } from "./element.ts";
import { isolateModal } from "./modal.ts";
import { addStyles } from "./styles.ts";
import { defaultText, type LockText } from "./text.ts";

/** Opens a modal dialog. `fill` replaces the built-in content and returns its cleanup. */
export function showDialog(
  document: Document,
  request: ConfirmRequest,
  overrides: Partial<LockText> = {},
  fill?: (container: HTMLElement) => () => void,
): () => void {
  addStyles(document);
  const text = { ...defaultText, ...overrides };
  const starter = document.activeElement;
  const dialog = element(document, "dialog", { class: "uk-dialog" });
  let clean: (() => void) | undefined;

  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    request.cancel();
  });
  // Chromium closes on a second Escape without a cancel event that can be prevented.
  dialog.addEventListener("close", () => request.cancel());

  if (fill) {
    dialog.setAttribute("aria-label", request.message);
    clean = fill(dialog);
  } else {
    const id = nextId();
    const title = element(document, "h2", {
      class: "uk-title",
      id,
      // Focus starts here, so a long message opens at its beginning.
      tabindex: "-1",
      autofocus: "",
    });
    const hint = element(document, "p", {
      class: "uk-hint",
      id: `${id}-hint`,
      role: "status",
    });
    const cancel = element(document, "button", {
      class: "uk-button",
      type: "button",
      "data-quiet": "",
    });
    const approve = element(document, "button", { class: "uk-button", type: "button" });
    title.textContent = request.message;
    hint.textContent = text.hint;
    cancel.textContent = text.cancel;
    approve.textContent = request.needsSetup ? text.setup : (request.actionLabel ?? text.confirm);
    cancel.addEventListener("click", request.cancel);
    approve.addEventListener("click", () => {
      approve.setAttribute("aria-disabled", "true");
      hint.textContent = text.verifying;
      request.approve();
    });
    dialog.setAttribute("aria-labelledby", id);
    dialog.setAttribute("aria-describedby", hint.id);
    dialog.append(title, hint, element(document, "div", { class: "uk-actions" }, cancel, approve));
  }

  const release = isolateModal(dialog);
  document.body.append(dialog);
  dialog.showModal();

  return () => {
    clean?.();
    release();
    dialog.remove();
    if (starter instanceof HTMLElement && starter.isConnected) starter.focus();
  };
}
