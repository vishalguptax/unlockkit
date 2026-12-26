import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import { Lock, LockConfig, useConfirm, useLock } from "unlockkit/react";
import { createFakeAuthenticator } from "unlockkit/testing";
import { setBored } from "./eyes.js";
import "./scenes.js";

const $ = (selector) => document.querySelector(selector);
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

function Payslip() {
  return (
    <div className="slip">
      <span>Your November pay</span>
      <strong>$4,851.50</strong>
      <span>Bonus letter attached. Don't tell Marcus.</span>
      <dl>
        <div>
          <dt>Gross</dt>
          <dd>$6,450.00</dd>
        </div>
        <div>
          <dt>Tax</dt>
          <dd>−$1,180.00</dd>
        </div>
        <div>
          <dt>Pension and health</dt>
          <dd>−$418.50</dd>
        </div>
      </dl>
    </div>
  );
}

function Shutter({ status, attempts, canRecover, setup, unlock, onStartOver }) {
  const isWaiting = status === "verifying";
  return (
    <div className="shutter">
      <div className="slats">
        {Array.from({ length: 9 }, (_, index) => (
          <i key={index} />
        ))}
      </div>
      <div className="sign">
        <h3>{isWaiting ? "Is it you?" : "Show's over."}</h3>
        <p role="status">
          {isWaiting
            ? "Look at your device."
            : attempts > 0
              ? "That didn't work. Try again."
              : "The payslip is not hidden behind this. It is gone from the page."}
        </p>
        <button type="button" className="open" onClick={status === "setup" ? setup : unlock}>
          Unlock it
        </button>
        {canRecover && (
          <button type="button" className="link" onClick={onStartOver}>
            Start over
          </button>
        )}
      </div>
    </div>
  );
}

/** Shows how much of the idle time is left. The lock itself keeps its own time. */
function Meter() {
  const bar = useRef(null);
  const [seconds, setSeconds] = useState(IDLE_SECONDS);
  useEffect(() => {
    let last = Date.now();
    const touch = () => {
      last = Date.now();
    };
    for (const name of ACTIVITY) addEventListener(name, touch, { passive: true, capture: true });
    const timer = setInterval(() => {
      const left = Math.max(0, IDLE_SECONDS - (Date.now() - last) / 1000);
      bar.current?.style.setProperty("--left", left / IDLE_SECONDS);
      setSeconds(Math.ceil(left));
    }, 100);
    return () => {
      clearInterval(timer);
      for (const name of ACTIVITY) removeEventListener(name, touch, { capture: true });
    };
  }, []);
  return (
    <div className="meter">
      <i ref={bar} />
      <span>
        {seconds > IDLE_SECONDS - 2 ? "Now take your hands off the mouse." : `Locks in ${seconds}…`}
      </span>
    </div>
  );
}

function Controls({ isSimulated }) {
  const { status, isLocked, lock, reset, markVerified } = useLock();
  const hasStarted = useRef(false);
  const wasOpen = useRef(false);
  useEffect(() => {
    // The visitor sees the payslip first. From then on, only an unlock brings it back.
    if (status === "setup" && !hasStarted.current) markVerified();
    if (status !== "pending") hasStarted.current = true;
  }, [status, markVerified]);

  useEffect(() => {
    if (status === "pending") return;
    document.documentElement.dataset.lock = isLocked ? "shut" : "open";
    setBored(isLocked);
    const card = $("#app");
    card.classList.toggle("slam", isLocked && wasOpen.current);
    const isOutOfView = card.getBoundingClientRect().bottom < 0;
    const note = $("#note");
    if (isLocked && wasOpen.current && isOutOfView) {
      note.textContent = "You stopped moving, so your payslip up there just locked itself.";
      note.classList.add("on");
      setTimeout(() => note.classList.remove("on"), 5000);
    }
    wasOpen.current = !isLocked;
  }, [status, isLocked]);

  const simulate = (on) => {
    reset();
    if (on) sessionStorage.setItem(SIMULATED, "yes");
    else sessionStorage.removeItem(SIMULATED);
    location.reload();
  };
  return (
    <>
      {isLocked ? (
        <div className="meter">Locked. This is the real thing, not a video.</div>
      ) : (
        <Meter />
      )}
      <p className="small">
        <button type="button" onClick={lock}>
          Lock it now
        </button>
        {isSimulated
          ? ". Unlocking is simulated here. "
          : ". Uses your real device unlock, and may save a passkey. "}
        <button type="button" onClick={() => simulate(!isSimulated)}>
          {isSimulated ? "Use my device" : "Fake it instead"}
        </button>
      </p>
    </>
  );
}

function ConfirmDemo() {
  const confirm = useConfirm();
  const [answer, setAnswer] = useState("");
  const ask = async () => {
    const ok = await confirm("Delete Tidepool?", { actionLabel: "Delete it" });
    setAnswer(ok ? "Deleted. Well, it was only pretend." : "Tidepool lives another day.");
  };
  return (
    <>
      <button type="button" onClick={ask}>
        Run it for real
      </button>
      <output>{answer}</output>
    </>
  );
}

function Demo({ isSimulated }) {
  const { reset, markVerified } = useLock();
  const startOver = () => {
    reset();
    markVerified();
  };
  return (
    <>
      <Lock screen={(state) => <Shutter {...state} onStartOver={startOver} />}>
        <Payslip />
      </Lock>
      {createPortal(<Controls isSimulated={isSimulated} />, $("#controls"))}
      {createPortal(<ConfirmDemo />, $("#confirm-demo"))}
    </>
  );
}

const isSimulated = sessionStorage.getItem(SIMULATED) === "yes" || !(await hasUnlock());
if (isSimulated) createFakeAuthenticator();
createRoot($("#app")).render(
  <LockConfig
    appName="UnlockKit demo"
    accountId={isSimulated ? "simulated" : "demo"}
    after={`${IDLE_SECONDS}s`}
    onRecover={() => location.reload()}
  >
    <Demo isSimulated={isSimulated} />
  </LockConfig>,
);
