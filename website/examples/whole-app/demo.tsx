import { useEffect, useState } from "react";
import { Lock, LockConfig } from "unlockkit/react";

// The lock covers the whole documentation page, so it starts from a button and Escape ends it.
export function App() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    // The lock keeps Escape to itself, so this listens before it.
    const leave = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", leave, { capture: true });
    return () => window.removeEventListener("keydown", leave, { capture: true });
  }, []);

  if (!isOpen) {
    return (
      <>
        <h1>Banyan Mail</h1>
        <button type="button" onClick={() => setIsOpen(true)}>
          Open the app
        </button>
      </>
    );
  }
  return (
    <LockConfig
      after={false}
      text={{ hint: "The button below always works in this demo. Escape ends it." }}
    >
      <Lock page>
        <h1>Inbox</h1>
        <p>Dr. Rao: your test results</p>
      </Lock>
    </LockConfig>
  );
}
