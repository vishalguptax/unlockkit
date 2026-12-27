import { useRef, useState } from "react";
import { useLock } from "unlockkit/react";

export function App() {
  const { verify } = useLock();
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function open() {
    setError("");
    setMessage("");
    dialog.current?.showModal();
  }

  async function deleteProject() {
    setError("");
    const isVerified = await verify({ onError: () => setError("Not verified. Try again.") });
    // The user may have closed the dialog while the device was asking.
    if (!isVerified || !dialog.current?.open) return;
    dialog.current.close();
    setMessage("Project deleted");
  }

  return (
    <>
      <button type="button" onClick={open}>
        Delete project
      </button>
      <p role="status">{message}</p>

      <dialog ref={dialog} aria-labelledby="delete-title">
        <h2 id="delete-title">Delete this project?</h2>
        <p>Your device asks for your face, fingerprint or PIN.</p>
        <p role="status">{error}</p>
        <button type="button" onClick={() => dialog.current?.close()}>
          Keep it
        </button>
        <button type="button" onClick={deleteProject}>
          Delete
        </button>
      </dialog>
    </>
  );
}
