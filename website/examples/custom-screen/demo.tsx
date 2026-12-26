import { useState } from "react";
import { Lock, LockConfig, useLock } from "unlockkit/react";
import { createFakeAuthenticator } from "unlockkit/testing";
import { UnlockScreen } from "./react.tsx";
import "./looks/midnight.css";
import "./looks/aurora.css";
import "./looks/ember.css";
import "./looks/paper.css";
import "./looks/terminal.css";
import "./demo.css";

const LOOKS = ["Default", "Midnight", "Aurora", "Ember", "Paper", "Terminal", "Own"];
const HINDI = {
  lockedTitle: "आगे बढ़ने के लिए अनलॉक करें",
  setupTitle: "अनलॉक सेट करें",
  hint: "चेहरे, फ़िंगरप्रिंट या PIN से खोलें।",
  unlock: "अनलॉक करें",
  setup: "सेट करें",
  verifying: "डिवाइस का इंतज़ार है…",
  failed: "नहीं हुआ। फिर से कोशिश करें।",
  recover: "अनलॉक नहीं हो रहा? फिर से साइन इन करें",
};
const device = createFakeAuthenticator();

export function App() {
  const { lock } = useLock();
  const [look, setLook] = useState("Midnight");
  const [isHindi, setIsHindi] = useState(false);
  const [fails, setFails] = useState(false);

  return (
    <LockConfig
      text={isHindi ? HINDI : {}}
      screen={look === "Own" ? (state) => <UnlockScreen {...state} /> : undefined}
      onRecover={() => window.alert("Your login page opens here.")}
    >
      <div data-own-styles>
        <fieldset className="looks" aria-label="Look">
          {LOOKS.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={name === look}
              onClick={() => {
                // Closed again, so that the chosen screen shows.
                lock();
                setLook(name);
              }}
            >
              <span className={`look-${name.toLowerCase()}`} />
              {name}
            </button>
          ))}
        </fieldset>
        <div className={`look-stage look-${look.toLowerCase()}`}>
          <Lock>
            <p className="balance">₹2,84,650</p>
          </Lock>
        </div>
        <label className="look-fail">
          <input
            type="checkbox"
            checked={isHindi}
            onChange={({ target }) => {
              lock();
              setIsHindi(target.checked);
            }}
          />
          Show it in Hindi
        </label>
        <label className="look-fail">
          <input
            type="checkbox"
            checked={fails}
            onChange={({ target }) => {
              device.behavior = target.checked ? "cancel" : "approve";
              setFails(target.checked);
            }}
          />
          Let every unlock fail
        </label>
      </div>
    </LockConfig>
  );
}
