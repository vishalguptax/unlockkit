import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import { Lock, LockConfig, useConfirm, useLock } from "unlockkit/react";
import { createFakeAuthenticator } from "unlockkit/testing";
import "./examples.js";
import { ripple } from "./field.js";

const SIMULATED = "unlockkit-site:simulated";
const IDLE_SECONDS = 12;

const ACTIVITY = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"];

async function hasUnlock() {
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

function Account() {
  const confirm = useConfirm();
  const [isSent, setIsSent] = useState(false);
  const send = async () => setIsSent(await confirm("Send €50 to Maya?", { actionLabel: "Send" }));
  return (
    <div className="account">
      <span>Savings</span>
      <strong>€18,240.60</strong>
      <ul>
        <li>
          <span>Salary</span>
          <span>+€3,150.00</span>
        </li>
        <li>
          <span>Rent</span>
          <span>−€1,120.00</span>
        </li>
        <li>
          <span>Pharmacy</span>
          <span>−€23.40</span>
        </li>
      </ul>
      <button type="button" onClick={send}>
        {isSent ? "Sent. Send again?" : "Send €50 to Maya"}
      </button>
    </div>
  );
}

function Caption({ isSimulated }) {
  const { status, isLocked, lock, reset, markVerified } = useLock();
  const hasStarted = useRef(false);
  useEffect(() => {
    // The visitor sees the account first. From then on, only an unlock brings it back.
    if (status === "setup" && !hasStarted.current) markVerified();
    if (status !== "pending") hasStarted.current = true;
  }, [status, markVerified]);
  useEffect(() => {
    if (status !== "pending") document.documentElement.dataset.lock = isLocked ? "shut" : "open";
  }, [status, isLocked]);

  useEffect(() => {
    if (isLocked) return;
    // Only a picture of the time left. The lock keeps its own time.
    const line = document.querySelector("#timer rect");
    const countdown = line.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: 1 }], {
      duration: IDLE_SECONDS * 1000,
      fill: "forwards",
    });
    const restart = () => {
      countdown.currentTime = 0;
    };
    for (const name of ACTIVITY) {
      addEventListener(name, restart, { passive: true, capture: true });
    }
    return () => {
      countdown.cancel();
      for (const name of ACTIVITY) removeEventListener(name, restart, { capture: true });
    };
  }, [isLocked]);
  const wasLocked = useRef(isLocked);
  useEffect(() => {
    if (hasStarted.current && wasLocked.current !== isLocked) ripple();
    wasLocked.current = isLocked;
  }, [isLocked]);

  const switchMode = () => {
    reset();
    if (isSimulated) sessionStorage.removeItem(SIMULATED);
    else sessionStorage.setItem(SIMULATED, "yes");
    location.reload();
  };
  if (!isLocked) {
    return (
      <>
        Stop moving for {IDLE_SECONDS} seconds, or{" "}
        <button type="button" onClick={lock}>
          lock it now
        </button>
      </>
    );
  }
  return (
    <>
      {isSimulated
        ? "Unlocking is simulated here. "
        : "This uses your real device unlock and may save a passkey. "}
      <button type="button" onClick={switchMode}>
        {isSimulated ? "Use my device" : "Simulate it"}
      </button>
    </>
  );
}

const isSimulated = sessionStorage.getItem(SIMULATED) === "yes" || !(await hasUnlock());
if (isSimulated) createFakeAuthenticator();
createRoot(document.querySelector("#app")).render(
  <LockConfig
    appName="UnlockKit demo"
    accountId={isSimulated ? "simulated" : "demo"}
    after={`${IDLE_SECONDS}s`}
    onRecover={() => location.reload()}
  >
    <Lock>
      <Account />
    </Lock>
    {createPortal(<Caption isSimulated={isSimulated} />, document.querySelector("#caption"))}
  </LockConfig>,
);
