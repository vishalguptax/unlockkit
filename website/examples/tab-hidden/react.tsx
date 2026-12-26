import { Lock, LockConfig } from "unlockkit/react";

export function App() {
  return (
    <LockConfig lockOnHide>
      <h1>Messages</h1>
      <Lock>
        <p>Kabir: the door code is 4471</p>
      </Lock>
    </LockConfig>
  );
}
