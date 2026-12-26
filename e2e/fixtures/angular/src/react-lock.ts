import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { Lock, useLock } from "unlockkit/react";

function LockButton() {
  const { lock } = useLock();
  return createElement("button", { type: "button", onClick: lock }, "Lock from React");
}

export function render(container: Element): void {
  createRoot(container).render([
    createElement(LockButton, { key: "button" }),
    createElement(Lock, { key: "lock" }, createElement("p", null, "React secret")),
  ]);
}
