import { useState } from "react";
import { type ConfirmRequest, LockConfig, useConfirm } from "unlockkit/react";

function Question({ message, actionLabel, needsSetup, approve, cancel }: ConfirmRequest) {
  return (
    <>
      <h2>{message}</h2>
      <p>This cannot be undone.</p>
      <button type="button" onClick={cancel}>
        Go back
      </button>
      <button type="button" onClick={approve}>
        {needsSetup ? "Set up and continue" : (actionLabel ?? "Continue")}
      </button>
    </>
  );
}

function DeleteProject() {
  const confirm = useConfirm();
  const [message, setMessage] = useState("");

  async function deleteProject() {
    if (!(await confirm("Delete this project?", { actionLabel: "Delete" }))) return;
    setMessage("Project deleted");
  }

  return (
    <>
      <button type="button" onClick={deleteProject}>
        Delete project
      </button>
      <p role="status">{message}</p>
    </>
  );
}

export function App() {
  return (
    <LockConfig confirmScreen={(request) => <Question {...request} />}>
      <DeleteProject />
    </LockConfig>
  );
}
