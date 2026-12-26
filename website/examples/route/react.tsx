import { useState } from "react";
import { Lock, LockConfig } from "unlockkit/react";

function PayrollPage() {
  return (
    <Lock>
      <h1>Payroll</h1>
      <p>Net pay: ₹84,500</p>
    </Lock>
  );
}

export function App() {
  // Your router does this part.
  const [route, setRoute] = useState("home");
  return (
    <LockConfig after="5m">
      <nav>
        <button type="button" onClick={() => setRoute("home")}>
          Home
        </button>
        <button type="button" onClick={() => setRoute("payroll")}>
          Payroll
        </button>
      </nav>
      {route === "payroll" ? <PayrollPage /> : <h1>Welcome back</h1>}
    </LockConfig>
  );
}
