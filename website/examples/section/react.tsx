import { Lock } from "unlockkit/react";

export function App() {
  return (
    <>
      <h1>Savings</h1>
      <Lock>
        <p>Balance: ₹2,84,650</p>
      </Lock>
    </>
  );
}
