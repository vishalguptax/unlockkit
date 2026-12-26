import { Lock, LockConfig } from "unlockkit/react";

export function App() {
  return (
    <LockConfig after="8s">
      <h1>Payroll</h1>
      <Lock>
        <p>Net pay: €4,120</p>
      </Lock>
    </LockConfig>
  );
}
