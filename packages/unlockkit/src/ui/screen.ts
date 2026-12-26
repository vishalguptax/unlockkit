import type { LockDetails, LockStatus } from "../core/engine.ts";
import { element, nextId, setText } from "./element.ts";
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
  const title = element(document, "h2", { class: "uk-title", id, tabindex: "-1" });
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
  // A group, because a page with several locks would otherwise get several equal landmarks.
  const root = element(
    document,
    "div",
    { class: "uk-screen", role: "group", "aria-labelledby": id },
    panel,
  );

  let current: ScreenState | undefined;
  let focused = false;
  let settingUp = false;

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
      if (!busy) settingUp = state.status === "setup";

      setText(
        title,
        unsupported ? text.unsupportedTitle : settingUp ? text.setupTitle : text.lockedTitle,
      );
      setText(hint, unsupported ? text.unsupportedHint : text.hint);
      setText(action, settingUp ? text.setup : text.unlock);
      action.hidden = unsupported;
      // `disabled` would drop keyboard focus while the system prompt is open.
      action.setAttribute("aria-disabled", String(busy));
      setText(recover, text.recover);
      recover.hidden = !state.canRecover || !state.recover;

      let message = "";
      if (state.status === "verifying") message = text.verifying;
      else if (state.canRecover && !state.recover) message = text.noRecovery;
      else if (state.attempts > 0) message = text.failed;
      setText(status, message);

      root.toggleAttribute("data-page", page);
      if (!root.isConnected) container.append(root);
      if (page && !focused && state.status !== "pending") {
        focused = true;
        title.focus({ preventScroll: true });
      }
    },
    destroy: () => root.remove(),
  };
}
