import { type ComponentType, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { useLock } from "unlockkit/react";
import { createFakeAuthenticator } from "unlockkit/testing";

type Module = { App: ComponentType };
// A folder has a `demo.tsx` only when its example takes too long to watch, such as a long timeout.
const examples = import.meta.glob<Module>([
  "../../examples/*/react.tsx",
  "../../examples/*/demo.tsx",
]);

function Controls() {
  const { status, isLocked, lock, reset } = useLock();
  return (
    <>
      <span role="status">
        {status === "setup" ? "Not set up yet" : isLocked ? "Locked" : "Open"}
      </span>
      <button type="button" onClick={lock} disabled={isLocked}>
        Lock now
      </button>
      <button type="button" onClick={reset}>
        Start again
      </button>
    </>
  );
}

async function start(host: HTMLElement): Promise<void> {
  const folder = `../../examples/${host.dataset.example}`;
  const load = examples[`${folder}/demo.tsx`] ?? examples[`${folder}/react.tsx`];
  const stage = host.querySelector("[data-stage]");
  const controls = host.querySelector("[data-controls]");
  if (!load || !stage || !controls)
    throw new Error(`The demo ${host.dataset.example} is incomplete`);
  // Documentation must never open a real device prompt or save a passkey.
  createFakeAuthenticator();
  const { App } = await load();
  createRoot(stage).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  createRoot(controls).render(<Controls />);
}

const host = document.querySelector<HTMLElement>("[data-example]");
if (host) await start(host);
