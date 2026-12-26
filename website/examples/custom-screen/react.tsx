import { Lock, LockConfig, type ScreenState } from "unlockkit/react";
import "./screen.css";

export function UnlockScreen(state: ScreenState) {
  const { status, error, canRecover, setup, unlock, recover } = state;
  const isNew = status === "setup";
  const isBusy = status === "verifying";
  const isUnsupported = status === "unsupported";

  let title = isNew ? "Set up unlock" : "Welcome back";
  let message = "Use your face, fingerprint or device PIN.";
  if (isBusy) {
    title = "One moment";
    message = "Follow the prompt on your device.";
  } else if (isUnsupported) {
    title = "This device can't unlock here";
    message = "Sign in again to continue.";
  } else if (error) {
    message = "That didn't work. Try again.";
  }

  function start() {
    if (isBusy) return;
    if (isNew) setup();
    else unlock();
  }

  return (
    <section className="unlock" data-status={status}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="4" y="11" width="16" height="10" rx="3" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </svg>
      <h2>{title}</h2>
      <p role="status">{message}</p>
      {!isUnsupported && (
        <button type="button" aria-disabled={isBusy} onClick={start}>
          {isNew ? "Set up" : "Unlock"}
        </button>
      )}
      {canRecover && recover && (
        <button type="button" className="unlock-recover" onClick={recover}>
          Sign in another way
        </button>
      )}
    </section>
  );
}

export function App() {
  return (
    <LockConfig
      screen={(state) => <UnlockScreen {...state} />}
      onRecover={() => window.location.assign("/login")}
    >
      <h1>Savings</h1>
      <Lock>
        <p>Balance: ₹2,84,650</p>
      </Lock>
    </LockConfig>
  );
}
