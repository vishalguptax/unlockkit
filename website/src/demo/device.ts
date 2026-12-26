import { createFakeAuthenticator } from "unlockkit/testing";

/** What answers the prompts: the visitor's device, or a simulation that always says yes. */
export type Mode = "real" | "simulated";

// The visitor's choice lasts for this tab. Which records are in place lasts as long as they do.
const CHOICE = "unlockkit-site:simulated";
const IN_PLACE = "unlockkit-site:records";
const RECORDS = ["credential", "session", "activity"];

export async function hasDeviceUnlock(): Promise<boolean> {
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

/**
 * All demos share one setup, so a visitor saves one passkey at most. A device cannot answer for a
 * simulated setup, so each mode keeps its own records and puts them in place before the lock reads them.
 */
function swapRecords(mode: Mode): void {
  try {
    const previous = localStorage.getItem(IN_PLACE) ?? "simulated";
    if (previous === mode) return;
    for (const name of RECORDS) {
      const key = `unlockkit:v1:default:${name}`;
      const current = localStorage.getItem(key);
      const own = localStorage.getItem(`unlockkit-site:${mode}:${name}`);
      if (current !== null) localStorage.setItem(`unlockkit-site:${previous}:${name}`, current);
      else localStorage.removeItem(`unlockkit-site:${previous}:${name}`);
      if (own !== null) localStorage.setItem(key, own);
      else localStorage.removeItem(key);
    }
    localStorage.setItem(IN_PLACE, mode);
  } catch {
    // Without storage, the lock keeps its records in memory and nothing can mix.
  }
}

/** Call this before the first lock renders. */
export async function startDevice(isAlwaysSimulated = false): Promise<Mode> {
  const isSimulated =
    isAlwaysSimulated || sessionStorage.getItem(CHOICE) === "yes" || !(await hasDeviceUnlock());
  const mode = isSimulated ? "simulated" : "real";
  swapRecords(mode);
  if (isSimulated) createFakeAuthenticator();
  return mode;
}

/**
 * The demo on the home page starts open without a setup. That must not open the other demos, which
 * begin with the setup.
 */
export function forgetOpenWithoutSetup(): void {
  try {
    if (localStorage.getItem("unlockkit:v1:default:credential") !== null) return;
    localStorage.removeItem("unlockkit:v1:default:session");
  } catch {
    // Nothing was kept.
  }
}

export function switchTo(mode: Mode): void {
  if (mode === "simulated") sessionStorage.setItem(CHOICE, "yes");
  else sessionStorage.removeItem(CHOICE);
  location.reload();
}
