import { Lock, type ScreenState } from "unlockkit/react";

function ShowButton({ status, canRecover, setup, unlock, recover }: ScreenState) {
  return (
    <>
      {status !== "unsupported" && (
        <button
          type="button"
          disabled={status === "verifying"}
          onClick={status === "setup" ? setup : unlock}
        >
          Show balance
        </button>
      )}
      {canRecover && recover && (
        <button type="button" onClick={recover}>
          Sign in again
        </button>
      )}
    </>
  );
}

export function App() {
  return (
    <dl>
      <dt>Account</dt>
      <dd>Savings</dd>
      <dt>Balance</dt>
      <dd>
        <Lock screen={ShowButton}>₹2,84,650</Lock>
      </dd>
    </dl>
  );
}
