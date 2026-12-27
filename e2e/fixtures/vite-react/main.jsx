import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { Lock, LockConfig, useConfirm, useLock } from "unlockkit/react";

function Toolbar() {
  const { status, lock, verify } = useLock();
  const confirm = useConfirm();
  const [answer, setAnswer] = useState("none");
  return (
    <header>
      <output aria-label="Status">{status}</output>
      <button type="button" onClick={lock}>
        Lock now
      </button>
      <button
        type="button"
        onClick={async () => setAnswer(String(await confirm("Send 50 euros?")))}
      >
        Pay
      </button>
      <button type="button" onClick={async () => setAnswer(String(await verify()))}>
        Send at once
      </button>
      <output aria-label="Answer">{answer}</output>
    </header>
  );
}

function App() {
  const [recovered, setRecovered] = useState(false);
  return (
    <LockConfig after="1m" appName="Fixture" onRecover={() => setRecovered(true)}>
      <main>
        <h1>Accounts</h1>
        <Toolbar />
        {recovered && <p>Log in again</p>}
        <Lock>
          <p>Balance: 1234</p>
        </Lock>
        <Lock keepMounted>
          <label>
            Note <input />
          </label>
        </Lock>
      </main>
    </LockConfig>
  );
}

createRoot(document.querySelector("#root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
