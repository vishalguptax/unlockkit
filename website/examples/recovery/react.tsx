import { type FormEvent, useState } from "react";
import { Lock, LockConfig, useLock } from "unlockkit/react";

// Replace this with your normal login request. Only your server can say who this is.
async function login(password: string): Promise<boolean> {
  return password === "demo";
}

function Login({ onDone }: { onDone: () => void }) {
  const { status, reset, markVerified } = useLock();
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    if (!(await login(String(password)))) {
      setMessage("Wrong password");
      return;
    }
    // A device that cannot unlock would only show the same screen again.
    if (status === "unsupported") markVerified();
    else reset();
    onDone();
  }

  return (
    <form onSubmit={submit}>
      <h1>Sign in again</h1>
      <label>
        Password <input name="password" type="password" autoComplete="current-password" />
      </label>
      <button type="submit">Sign in</button>
      <p role="status">{message}</p>
    </form>
  );
}

export function App() {
  const [needsLogin, setNeedsLogin] = useState(false);

  return (
    <LockConfig onRecover={() => setNeedsLogin(true)}>
      {needsLogin ? (
        <Login onDone={() => setNeedsLogin(false)} />
      ) : (
        <Lock>
          <h1>Health record</h1>
          <p>Blood type: O negative</p>
        </Lock>
      )}
    </LockConfig>
  );
}
