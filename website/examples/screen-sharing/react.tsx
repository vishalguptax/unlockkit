import { useEffect } from "react";
import { Lock, useLock } from "unlockkit/react";

export function App() {
  const { isLocked, lock } = useLock();

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!event.ctrlKey || !event.shiftKey || event.key.toLowerCase() !== "l") return;
      event.preventDefault();
      lock();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lock]);

  return (
    <>
      <h1>Revenue this month</h1>
      <Lock>
        <p>₹42,60,000</p>
      </Lock>
      <button type="button" aria-keyshortcuts="Control+Shift+L" disabled={isLocked} onClick={lock}>
        Hide numbers
      </button>
    </>
  );
}
