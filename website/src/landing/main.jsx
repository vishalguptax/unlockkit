import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import { Lock, LockConfig, useConfirm, useLock } from "unlockkit/react";
import "./page.js";
import { startDevice, switchTo } from "../demo/device.ts";
import { ripple } from "./field.js";
import { connectDevice } from "./try.js";

const IDLE_SECONDS = 12;

const ACTIVITY = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"];

function Account() {
  const confirm = useConfirm();
  const [isSent, setIsSent] = useState(false);
  const send = async () => setIsSent(await confirm("Send ₹500 to Meera?", { actionLabel: "Send" }));
  return (
    <div className="account">
      <span>Savings</span>
      <strong>₹2,84,650</strong>
      <ul>
        <li>
          <span>Salary</span>
          <span>+₹85,000</span>
        </li>
        <li>
          <span>Rent</span>
          <span>−₹28,000</span>
        </li>
        <li>
          <span>Chai</span>
          <span>−₹20</span>
        </li>
      </ul>
      <button type="button" onClick={send}>
        {isSent ? "Sent. Send again?" : "Send ₹500 to Meera"}
      </button>
    </div>
  );
}

function Caption({ isSimulated }) {
  const { status, isLocked, lock, setup, markVerified } = useLock();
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
  const shown = useRef(null);
  useEffect(() => {
    // Nothing runs while the page loads: the first state is not a change.
    if (status === "pending" || (status === "setup" && shown.current === null)) return;
    if (shown.current !== null && shown.current !== isLocked) ripple();
    shown.current = isLocked;
  }, [status, isLocked]);

  // The examples further down ask the same device. `setup` unlocks when there already is a setup.
  useEffect(() => {
    if (!isSimulated) connectDevice(setup);
  }, [isSimulated, setup]);

  // The real setup stays, so that coming back does not save another passkey.
  const switchMode = () => switchTo(isSimulated ? "real" : "simulated");
  if (status === "pending" || (status === "setup" && !hasStarted.current)) return null;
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

const isSimulated = (await startDevice()) === "simulated";
document.querySelector("#examples").dataset.device = isSimulated ? "simulated" : "real";

function Demo() {
  const { reset } = useLock();
  // The way out for a visitor who has deleted the passkey. A real app asks for the login first.
  const recover = () => {
    reset();
    location.reload();
  };
  return (
    <LockConfig appName="UnlockKit demo" after={`${IDLE_SECONDS}s`} onRecover={recover}>
      <Lock>
        <Account />
      </Lock>
      {createPortal(<Caption isSimulated={isSimulated} />, document.querySelector("#caption"))}
    </LockConfig>
  );
}

createRoot(document.querySelector("#app")).render(<Demo />);
