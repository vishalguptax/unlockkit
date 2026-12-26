import { Lock } from "unlockkit/react";

export function App() {
  return (
    <>
      <h1>Savings</h1>
      <Lock>
        <p>Balance: €18,240.60</p>
      </Lock>
    </>
  );
}
