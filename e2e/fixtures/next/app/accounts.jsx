"use client";

import { Lock, useLock } from "unlockkit/react";

function Balance() {
  return <p>Balance: {1000 + 234}</p>;
}

export function Accounts() {
  const { status, lock } = useLock();
  return (
    <main>
      <h1>Accounts</h1>
      <output aria-label="Status">{status}</output>
      <button type="button" onClick={lock}>
        Lock now
      </button>
      <Lock>
        <Balance />
      </Lock>
    </main>
  );
}
