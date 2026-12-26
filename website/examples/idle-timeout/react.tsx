import { Lock, LockConfig } from "unlockkit/react";

export function App() {
  return (
    <LockConfig after="2m">
      <h1>Payroll</h1>
      <Lock>
        <p>Net pay: ₹84,500</p>
      </Lock>
    </LockConfig>
  );
}
