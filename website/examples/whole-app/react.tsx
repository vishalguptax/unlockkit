import { Lock, LockConfig } from "unlockkit/react";

function MailApp() {
  return (
    <main>
      <h1>Inbox</h1>
      <p>Dr. Rao: your test results</p>
    </main>
  );
}

export function App() {
  return (
    <LockConfig appName="Banyan Mail" after="5m" onRecover={() => window.location.assign("/login")}>
      <Lock page>
        <MailApp />
      </Lock>
    </LockConfig>
  );
}
