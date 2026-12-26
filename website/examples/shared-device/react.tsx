import { useState } from "react";
import { Lock, LockConfig, useLock } from "unlockkit/react";

const asha = { id: "staff-1", name: "Asha", sales: "₹18,450" };
const irfan = { id: "staff-2", name: "Irfan", sales: "₹12,300" };

export function App() {
  const { lock } = useLock();
  const [person, setPerson] = useState(asha);

  function switchTo(next: typeof asha) {
    // Lock first, or the last person's session stays open for a while.
    lock();
    setPerson(next);
  }

  return (
    <LockConfig accountId={person.id} after="30s" maxAge="10m">
      <nav>
        <button type="button" onClick={() => switchTo(asha)}>
          Asha
        </button>
        <button type="button" onClick={() => switchTo(irfan)}>
          Irfan
        </button>
        <button type="button" onClick={lock}>
          Lock till
        </button>
      </nav>
      <h1>Sales today: {person.name}</h1>
      <Lock>
        <p>{person.sales}</p>
      </Lock>
    </LockConfig>
  );
}
