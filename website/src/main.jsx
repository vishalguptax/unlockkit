import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import { Lock, LockConfig, useConfirm, useLock } from "unlockkit/react";
import { createFakeAuthenticator } from "unlockkit/testing";
import { looks, samples } from "./content.js";

const $ = (selector) => document.querySelector(selector);
const SIMULATED = "unlockkit-site:simulated";

async function hasUnlock() {
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

const slip = [
  ["Gross pay", "$6,450.00"],
  ["Income tax", "−$1,180.00"],
  ["Pension", "−$322.50"],
  ["Health plan", "−$96.00"],
];

function Payslip() {
  return (
    <div className="slip">
      <div className="net">$4,851.50</div>
      <span style={{ color: "var(--soft)" }}>Net pay for November, sample data</span>
      <dl>
        {slip.map(([name, amount]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{amount}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function HrApp() {
  return (
    <div className="hr">
      <aside>
        <strong>Harbor HR</strong>
        <span>Home</span>
        <span>Time off</span>
        <span data-on="">Pay</span>
        <span>Documents</span>
        <span>Team</span>
      </aside>
      <div className="hr-main">
        <header>
          <b>Your payslip</b>
          <span>November</span>
        </header>
        <div className="vault">
          <Lock>
            <Payslip />
          </Lock>
        </div>
      </div>
    </div>
  );
}

function Controls({ simulated }) {
  const { isLocked, lock, reset } = useLock();
  const [left, setLeft] = useState(0);
  const timer = useRef(0);
  useEffect(() => {
    if (left === 0) return;
    timer.current = setTimeout(() => {
      if (left === 1) lock();
      setLeft(left - 1);
    }, 1000);
    return () => clearTimeout(timer.current);
  }, [left, lock]);

  const simulate = (on) => {
    reset();
    if (on) sessionStorage.setItem(SIMULATED, "yes");
    else sessionStorage.removeItem(SIMULATED);
    location.reload();
  };
  return (
    <>
      <div className="bar">
        <button type="button" disabled={isLocked} onClick={lock}>
          Lock now
        </button>
        <button type="button" disabled={isLocked || left > 0} onClick={() => setLeft(3)}>
          {left > 0 ? `Walking away… ${left}` : "Walk away from the desk"}
        </button>
        <button type="button" onClick={reset}>
          Reset the demo
        </button>
      </div>
      {simulated ? (
        <p>
          This is a simulation: your device is not asked, and every unlock succeeds.{" "}
          <button type="button" onClick={() => simulate(false)}>
            Use my device
          </button>
        </p>
      ) : (
        <p>
          This is the real package with your device's real unlock. Your browser may save a passkey
          for this site. Nothing is sent anywhere.{" "}
          <button type="button" onClick={() => simulate(true)}>
            Simulate it instead
          </button>
        </p>
      )}
    </>
  );
}

function ConfirmDemo() {
  const confirm = useConfirm();
  const [answer, setAnswer] = useState("Try it");
  const ask = async () => {
    const ok = await confirm("Send $4,851.50 to savings?", { actionLabel: "Send" });
    setAnswer(
      ok ? "Confirmed. No money moved, this is a demo." : "Not confirmed, so nothing happens.",
    );
  };
  return (
    <>
      <button type="button" onClick={ask}>
        Send $4,851.50
      </button>
      <p role="status">{answer}</p>
    </>
  );
}

const text = {
  setupTitle: "This payslip is locked",
  lockedTitle: "This payslip is locked",
  setup: "Try the lock",
};

function Demo({ simulated }) {
  return (
    <LockConfig
      appName="UnlockKit demo"
      accountId={simulated ? "simulated" : "demo"}
      text={text}
      onRecover={() => location.reload()}
    >
      <HrApp />
      {createPortal(<Controls simulated={simulated} />, $("#controls"))}
      {createPortal(<ConfirmDemo />, $("#confirm-demo"))}
    </LockConfig>
  );
}

const simulated = sessionStorage.getItem(SIMULATED) === "yes" || !(await hasUnlock());
if (simulated) createFakeAuthenticator();
createRoot($("#app")).render(<Demo simulated={simulated} />);

// The rest of the page needs no framework.
const TOKENS =
  /(\/\/.*|\/\*.*?\*\/)|("[^"]*"|`[^`]*`)|(<\/?[\w-]+|\/?>)|\b(import|from|const|await|if|export|providers)\b/g;
function paint(target, code) {
  target.replaceChildren();
  let last = 0;
  for (const match of code.matchAll(TOKENS)) {
    const kind = ["c", "s", "t", "k"][match.slice(1).findIndex(Boolean)];
    const span = document.createElement("span");
    span.className = kind;
    span.textContent = match[0];
    target.append(code.slice(last, match.index), span);
    last = match.index + match[0].length;
  }
  target.append(code.slice(last));
}

const tabs = samples.map(({ name, code }, index) => {
  const tab = document.createElement("button");
  Object.assign(tab, { type: "button", role: "tab", textContent: name });
  tab.addEventListener("click", () => select(index));
  tab.addEventListener("keydown", ({ key }) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[key];
    if (step) select((index + step + samples.length) % samples.length, true);
  });
  $("#tabs").append(tab);
  return { tab, code };
});
function select(index, focus = false) {
  tabs.forEach(({ tab }, i) => {
    tab.ariaSelected = String(i === index);
    tab.tabIndex = i === index ? 0 : -1;
  });
  paint($("#sample"), tabs[index].code);
  localStorage.setItem("unlockkit-site:framework", String(index));
  if (focus) tabs[index].tab.focus();
}
select(Number(localStorage.getItem("unlockkit-site:framework")) % samples.length || 0);

const lookButtons = looks.map((look) => {
  const button = document.createElement("button");
  Object.assign(button, { type: "button", textContent: look.name });
  button.addEventListener("click", () => {
    const { style } = $("#stage");
    for (const { vars } of looks) for (const name in vars) style.removeProperty(name);
    for (const [name, value] of Object.entries(look.vars)) style.setProperty(name, value);
    for (const other of lookButtons) other.ariaPressed = String(other === button);
    const lines = Object.entries(look.vars).map(([name, value]) => `  ${name}: ${value};`);
    paint(
      $("#theme-code"),
      lines.length ? `:root {\n${lines.join("\n")}\n}` : "/* Nothing to write. */",
    );
  });
  $("#looks").append(button);
  return button;
});
lookButtons[1].click();

for (const button of document.querySelectorAll("[data-copy]")) {
  const label = button.querySelector("span");
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      label.textContent = "Copied";
    } catch {
      label.textContent = "Press Ctrl+C";
      getSelection().selectAllChildren(button.querySelector("code"));
    }
    setTimeout(() => {
      label.textContent = "Copy";
    }, 1600);
  });
}

const theme = $("#theme");
const systemDark = matchMedia("(prefers-color-scheme: dark)");
const isDark = () =>
  (document.documentElement.dataset.theme ?? (systemDark.matches ? "dark" : "light")) === "dark";
const label = () => {
  theme.textContent = isDark() ? "Light" : "Dark";
};
theme.addEventListener("click", () => {
  document.documentElement.dataset.theme = isDark() ? "light" : "dark";
  label();
});
label();
