import type { Engine, LockPolicy } from "../core/types.ts";

export function setHidden(element: HTMLElement, hidden: boolean): void {
  element.inert = hidden;
  element.style.display = hidden ? "none" : "contents";
  if (!hidden) return;
  // A modal dialog blocks the rest of the page, so the lock screen too, even when it is not visible.
  for (const dialog of element.querySelectorAll<HTMLDialogElement>("dialog:modal")) dialog.close();
}

export interface GuardOptions {
  readonly policy: LockPolicy;
  /** The records that the content was created for. It never shows for others. */
  readonly generation: number;
  /** Whether the settings of the content's config are in use. */
  readonly isActive: () => boolean;
}

/**
 * Hides `element` the moment its lock closes. Frameworks remove content in a later render, and that
 * render can be delayed by a suspended component or dropped after an error elsewhere in the app.
 */
export function guardContent(
  engine: Engine,
  element: HTMLElement,
  { policy, generation, isActive }: GuardOptions,
): () => void {
  const update = () => {
    const isOpen =
      isActive() &&
      engine.getGeneration() === generation &&
      engine.getStatus(policy) === "unlocked";
    setHidden(element, !isOpen);
  };
  try {
    const unsubscribe = engine.subscribe(update, policy);
    update();
    return unsubscribe;
  } catch (cause) {
    // An invalid duration. Some frameworks only log this and go on.
    setHidden(element, true);
    throw cause;
  }
}
