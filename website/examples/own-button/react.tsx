import { useState } from "react";
import { useLock } from "unlockkit/react";

export function App() {
  const { verify } = useLock();
  const [message, setMessage] = useState("");

  async function pay() {
    setMessage("");
    const isVerified = await verify({ onError: () => setMessage("Not verified. Try again.") });
    if (isVerified) setMessage("₹500 paid to Priya");
  }

  return (
    <>
      <button type="button" onClick={pay}>
        Pay Priya ₹500
      </button>
      <p role="status">{message}</p>
    </>
  );
}
