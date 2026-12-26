const OUTSIDE_EVENTS = ["pointerdown", "mousedown", "touchstart", "click", "focusin"] as const;

/**
 * Lets a modal work above another library's open dialog. Radix, Reka UI and Bits UI close theirs
 * on any press or focus outside it, and take Escape before it gets here. Returns the cleanup.
 */
export function isolateModal(dialog: HTMLDialogElement): () => void {
  const stop = (event: Event) => event.stopPropagation();
  for (const name of OUTSIDE_EVENTS) dialog.addEventListener(name, stop);

  // They listen on the document while capturing, so only the window comes earlier. The browser
  // still turns the key press into this dialog's own "cancel" event.
  const keepEscape = (event: KeyboardEvent) => {
    if (event.key === "Escape" && dialog.matches(":modal")) event.stopPropagation();
  };
  const window = dialog.ownerDocument.defaultView;
  window?.addEventListener("keydown", keepEscape, { capture: true });
  return () => window?.removeEventListener("keydown", keepEscape, { capture: true });
}
