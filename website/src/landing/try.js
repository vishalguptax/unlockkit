// A small app to try the lock on. The window is a picture with buttons, because all locks on a page
// open together. The question to the device is real, unless the visitor's browser has no device unlock.
const $ = (selector) => document.querySelector(selector);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const IDLE_SECONDS = 4;
const DEVICE_TIME = 900;

const SCENES = {
  number: {
    part: "number",
    code: "<Lock><Balance /></Lock>",
    locked: "Only the balance is locked.",
    page: "section",
  },
  page: {
    part: "page",
    code: "<Lock><BillingPage /></Lock>",
    locked: "The page is locked. The menu still works.",
    page: "route",
  },
  app: {
    part: "app",
    code: "<Lock page><App /></Lock>",
    locked: "The whole app is locked.",
    page: "whole-app",
  },
  function: {
    part: "function",
    code: 'if (await confirm("Delete project?")) remove();',
    open: "Press Delete project. It asks for your device first.",
    page: "action",
  },
  idle: {
    part: "app",
    code: '<LockConfig after="2m" lockOnHide>',
    open: `Keep your hands off for ${IDLE_SECONDS} seconds.`,
    locked: "You were away, so the app locked itself.",
    page: "idle-timeout",
  },
};

const root = $("#examples");
const mock = $("#window");
const cover = $(".cover");
const hint = $("#hint");
const again = $("#again");
const remove = $("#remove");
const picks = root.querySelectorAll("[data-scene]");
let name = "number";
let timer = 0;
let countdown = null;
let scan = () => {};
/** Asks the visitor's device, and says whether it agreed. Without one, the picture plays its part. */
let askRealDevice = null;

/** Puts the cover exactly over the part that the scene locks. */
function place() {
  const part = mock.querySelector(`[data-part="${SCENES[name].part}"]`);
  const box = { left: 0, top: 0, width: mock.clientWidth, height: mock.clientHeight };
  if (part) {
    box.width = part.offsetWidth;
    box.height = part.offsetHeight;
    for (let element = part; element !== mock; element = element.offsetParent) {
      box.left += element.offsetLeft;
      box.top += element.offsetTop;
    }
  }
  for (const [side, value] of Object.entries(box)) cover.style[side] = `${value}px`;
}

function show(state) {
  const hadFocus = mock.contains(document.activeElement) || document.activeElement === again;
  clearTimeout(timer);
  countdown?.cancel();
  countdown = null;
  root.dataset.state = state;
  const { part, locked, open } = SCENES[name];
  const isLocked = state === "locked" || state === "device";
  // What is locked cannot be reached with the keyboard either.
  for (const element of mock.querySelectorAll(".side, .page, [data-part]")) {
    element.inert =
      (isLocked && (part === "app" || element.dataset.part === part)) || state.startsWith("ask");
  }
  cover.inert = !isLocked;
  $(".ask").inert = !state.startsWith("ask");
  again.hidden = state !== "open" || Boolean(open);
  if (state === "locked") hint.textContent = locked;
  if (state === "open") hint.textContent = open ?? "Unlocked.";
  if (state === "device" || state === "asked") hint.textContent = "Your face, fingerprint or PIN.";
  if (state === "ask") hint.textContent = "The function waits for the answer.";
  if (state === "open" && name === "idle") startCountdown();
  if (hadFocus) {
    const next = {
      locked: "#unlock",
      ask: "#confirm",
      open: name === "function" ? "#remove" : "#again",
    };
    if (next[state]) $(next[state]).focus({ preventScroll: true });
  }
}

function startCountdown() {
  countdown = $("#idle rect").animate([{ strokeDashoffset: 0 }, { strokeDashoffset: 1 }], {
    duration: IDLE_SECONDS * 1000,
    fill: "forwards",
  });
  countdown.onfinish = () => show("locked");
}
for (const event of ["pointermove", "pointerdown", "keydown", "scroll"]) {
  addEventListener(
    event,
    () => {
      if (countdown) countdown.currentTime = 0;
    },
    { passive: true },
  );
}

/** The light passes over the fingerprint behind the window until the device has answered. */
async function askDevice(state, back, done) {
  // First, because a browser only shows its prompt right after a click.
  const answer = askRealDevice?.();
  show(state);
  if (answer) {
    const start = performance.now();
    const pass = () => {
      if (root.dataset.state !== state) return scan(-1);
      if (!calm.matches) scan(((performance.now() - start) / (DEVICE_TIME * 2)) % 1);
      requestAnimationFrame(pass);
    };
    pass();
    const isVerified = await answer;
    // The visitor may have picked another example in the meantime.
    if (root.dataset.state !== state) return;
    if (isVerified) return done();
    show(back);
    hint.textContent = "Not confirmed. Try again.";
    return;
  }
  const start = performance.now();
  const step = () => {
    const progress = (performance.now() - start) / DEVICE_TIME;
    if (root.dataset.state !== state) return scan(-1);
    if (progress >= 1) {
      scan(-1);
      return done();
    }
    if (!calm.matches) scan(progress);
    requestAnimationFrame(step);
  };
  step();
}

function choose(next) {
  name = next;
  for (const pick of picks) pick.ariaPressed = String(pick.dataset.scene === name);
  const { code, page, locked, open } = SCENES[name];
  // Our own names stand out. Every second part of the split is one of them.
  const parts = code.split(/(LockConfig|Lock|confirm)/).map((text, index) => {
    return index % 2 ? Object.assign(document.createElement("b"), { textContent: text }) : text;
  });
  $("#line").replaceChildren(...parts);
  $("#more").href = `${$("#more").dataset.base}${page}/`;
  remove.textContent = "Delete project";
  remove.style.visibility = name === "function" ? "" : "hidden";
  show("open");
  place();
  if (open) return;
  // Open for a moment, so that the visitor sees what goes away.
  hint.textContent = locked;
  again.hidden = true;
  timer = setTimeout(() => show("locked"), calm.matches ? 0 : 700);
}

for (const pick of picks) pick.addEventListener("click", () => choose(pick.dataset.scene));
$("#unlock").addEventListener("click", () => askDevice("device", "locked", () => show("open")));
again.addEventListener("click", () => show("locked"));
remove.addEventListener("click", () => {
  remove.textContent = "Delete project";
  show("ask");
});
$("#cancel").addEventListener("click", () => {
  show("open");
  hint.textContent = "Cancelled, so nothing was deleted.";
});
$("#confirm").addEventListener("click", () =>
  askDevice("asked", "ask", () => {
    remove.textContent = "Deleted";
    show("open");
    hint.textContent = "Confirmed, so the function ran.";
  }),
);

// Also runs once at the start, right after the browser has laid out the page. Measuring earlier would
// make it lay out everything twice.
new ResizeObserver(place).observe(mock);
const firstLook = new IntersectionObserver(
  ([entry]) => {
    if (!entry.isIntersecting) return;
    firstLook.disconnect();
    choose(name);
  },
  { threshold: 0.4 },
);
firstLook.observe(mock);

export function connectDevice(ask) {
  askRealDevice = ask;
}

export function connectScan(light) {
  scan = light;
}
