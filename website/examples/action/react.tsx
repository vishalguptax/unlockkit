import { useState } from "react";
import { useConfirm } from "unlockkit/react";

export function App() {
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
