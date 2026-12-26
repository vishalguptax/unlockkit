import { useState } from "react";
import { Lock, LockConfig, useLock } from "unlockkit/react";

// In your app, the user comes from your login. Use your own ID, not an email address.
const users = [
  { id: "user-81", name: "Meera", note: "Ask for a raise in April" },
  { id: "user-94", name: "Rohan", note: "Surprise for Amma on Diwali" },
];

export function App() {
  const { lock } = useLock();
  const [user, setUser] = useState<(typeof users)[number] | null>(null);

  function logOut() {
    lock();
    setUser(null);
  }

  if (!user) {
    return (
      <>
        <h1>Who is signing in?</h1>
        <nav>
          {users.map((next) => (
            <button key={next.id} type="button" onClick={() => setUser(next)}>
              {next.name}
            </button>
          ))}
        </nav>
      </>
    );
  }
  return (
    <LockConfig accountId={user.id}>
      <h1>{user.name}'s notes</h1>
      <Lock>
        <p>{user.note}</p>
      </Lock>
      <button type="button" onClick={logOut}>
        Log out
      </button>
    </LockConfig>
  );
}
