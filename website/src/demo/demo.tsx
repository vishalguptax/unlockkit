import { type ComponentType, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { type LockStatus, useLock } from "unlockkit/react";
import {
  forgetOpenWithoutSetup,
  hasDeviceUnlock,
  type Mode,
  startDevice,
  switchTo,
} from "./device.ts";

type Module = { App: ComponentType };
// A folder has a `demo.tsx` only when its example takes too long to watch, such as a long timeout.
const examples = import.meta.glob<Module>([
  "../../examples/*/react.tsx",
  "../../examples/*/demo.tsx",
]);

const LABELS: Partial<Record<LockStatus, string>> = {
  setup: "Not set up yet",
  verifying: "Waiting…",
  unlocked: "Open",
};

function Controls({ mode }: { mode: Mode }) {
  const { status, isLocked, lock, reset } = useLock();
  return (
    <>
      <span role="status">{LABELS[status] ?? "Locked"}</span>
      <button type="button" onClick={lock} disabled={isLocked}>
        Lock now
      </button>
      {/* On a real device, the next setup saves another passkey. The button must not hide that. */}
      <button type="button" onClick={reset} disabled={mode === "real" && status === "setup"}>
        {mode === "real" ? "Remove setup" : "Start again"}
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
  const isAlwaysSimulated = host.dataset.device === "simulated";
  const canUseDevice = !isAlwaysSimulated && (await hasDeviceUnlock());
  const mode = await startDevice(isAlwaysSimulated);
  host.dataset.device = mode;
  forgetOpenWithoutSetup();
  const change = document.querySelector<HTMLButtonElement>("[data-change-device]");
  if (change && canUseDevice) {
    const other = mode === "real" ? "simulated" : "real";
    change.textContent = other === "real" ? "Use my device" : "Simulate it";
    change.addEventListener("click", () => switchTo(other));
    change.hidden = false;
  }
  const { App } = await load();
  createRoot(stage).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  createRoot(controls).render(<Controls mode={mode} />);
}

const host = document.querySelector<HTMLElement>("[data-example]");
if (host) await start(host);
