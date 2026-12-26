import type { LockDetails, LockStatus } from "../core/types.ts";
import { element, nextId, setText } from "./element.ts";
import { isolateModal } from "./modal.ts";
import { addStyles } from "./styles.ts";
import { defaultText, type LockText } from "./text.ts";

export interface ScreenState extends LockDetails {
  readonly status: LockStatus;
  setup(): void;
  unlock(): void;
  /** `undefined` when the app has not set up recovery. */
  readonly recover: (() => void) | undefined;
}

interface ScreenView {
  readonly page: boolean;
  readonly text?: Partial<LockText> | undefined;
}

export interface Screen {
  update(state: ScreenState, view: ScreenView): void;
  destroy(): void;
}

/** Fills `container` with the built-in setup and lock screen. */
export function mountScreen(container: HTMLElement): Screen {
  const document = container.ownerDocument;
  addStyles(document);

  const id = nextId();
  const title = element(document, "h2", { class: "uk-title", id, tabindex: "-1", autofocus: "" });
  const hint = element(document, "p", { class: "uk-hint" });
  const action = element(document, "button", { class: "uk-button", type: "button" });
  const status = element(document, "p", { class: "uk-status", role: "status" });
  const recover = element(document, "button", {
    class: "uk-button",
    type: "button",
    "data-quiet": "",
  });
  const panel = element(
    document,
    "div",
    { class: "uk-panel" },
    title,
    hint,
    action,
    status,
    recover,
  );
  const root = element(document, "div", { class: "uk-screen" }, panel);
  // Modal, so the keyboard and screen readers cannot reach what a page lock covers.
  const shell = element(document, "dialog", { class: "uk-page", "aria-labelledby": id });
  shell.addEventListener("cancel", (event) => event.preventDefault());
  // Chromium closes on a second Escape without a cancel event that can be prevented.
  shell.addEventListener("close", syncShell);
  const release = isolateModal(shell);
  let observer: ResizeObserver | undefined;

  /** Keeps the shell open exactly while it can be seen. A hidden modal would block the page. */
  function syncShell(): void {
    if (!shell.isConnected) return;
    const isRendered = container.getClientRects().length > 0;
    if (isRendered === shell.matches(":modal")) return;
    if (shell.open) shell.close();
    if (isRendered) shell.showModal();
  }

  function place(page: boolean): void {
    if (root.isConnected && page === shell.contains(root)) return;
    observer?.disconnect();
    observer = undefined;
    shell.remove();
    if (page) {
      root.removeAttribute("role");
      root.removeAttribute("aria-labelledby");
      shell.append(root);
      container.append(shell);
      observer = new ResizeObserver(syncShell);
      observer.observe(container);
    } else {
      // A group, because a page with several locks would otherwise get several equal landmarks.
      root.setAttribute("role", "group");
      root.setAttribute("aria-labelledby", id);
      container.append(root);
    }
  }

  let current: ScreenState | undefined;
  let settingUp = false;
  let isDamaged = false;

  action.addEventListener("click", () => {
    if (current?.status === "setup") current.setup();
    else if (current?.status === "locked") current.unlock();
  });
  recover.addEventListener("click", () => current?.recover?.());

  return {
    update(state, { page, text: overrides }) {
      current = state;
      const text = { ...defaultText, ...overrides };
      const busy = state.status === "verifying" || state.status === "pending";
      const unsupported = state.status === "unsupported";
      // While the prompt is open, keep the wording of what started it.
      if (!busy) {
        settingUp = state.status === "setup";
        // Recovery before any attempt means that the stored setup is unusable.
        isDamaged =
          state.status === "locked" && state.canRecover && (isDamaged || state.attempts === 0);
      }
      const cannotUnlock = unsupported || isDamaged;

      setText(
        title,
        unsupported ? text.unsupportedTitle : settingUp ? text.setupTitle : text.lockedTitle,
      );
      setText(hint, cannotUnlock ? (state.recover ? text.unsupportedHint : "") : text.hint);
      setText(action, settingUp ? text.setup : text.unlock);
      action.hidden = cannotUnlock;
      // `disabled` would drop keyboard focus while the system prompt is open.
      action.setAttribute("aria-disabled", String(busy));
      setText(recover, text.recover);
      recover.hidden = !state.canRecover || !state.recover;
      recover.toggleAttribute("data-quiet", !cannotUnlock);

      let message = "";
      if (state.status === "verifying") message = text.verifying;
      else if (state.canRecover && !state.recover) message = text.noRecovery;
      // "unknown" also covers a recovery that failed, which is not an unlock attempt.
      else if (state.attempts > 0 || state.error?.code === "unknown") message = text.failed;
      setText(status, message);

      place(page);
      if (page) syncShell();
    },
    destroy() {
      observer?.disconnect();
      release();
      shell.remove();
      root.remove();
    },
  };
}
