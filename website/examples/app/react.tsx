import { useState } from "react";
import { Lock, LockConfig, useConfirm, useLock } from "unlockkit/react";

function Payroll() {
  const { status, isLocked, lock } = useLock();
  const confirm = useConfirm();
  const [message, setMessage] = useState("");

  async function pay() {
    const isConfirmed = await confirm("Pay ₹84,500 to Priya?", { actionLabel: "Pay" });
    setMessage(isConfirmed ? "Payment sent" : "Nothing was paid");
  }

  return (
    <>
      <h1>Payroll</h1>
      <p>Lock status: {status}</p>
      <Lock>
        <p>Priya's net pay: ₹84,500</p>
      </Lock>
      <button type="button" onClick={lock} disabled={isLocked}>
        Hide payroll
      </button>
      <button type="button" onClick={pay}>
        Pay Priya
      </button>
      <p role="status">{message}</p>
    </>
  );
}

export function App() {
  return (
    <LockConfig appName="Banyan" after="2m" onRecover={() => window.location.assign("/login")}>
      <Payroll />
    </LockConfig>
  );
}
