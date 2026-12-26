import { samples } from "./content.js";

const $ = (selector) => document.querySelector(selector);
const calm = matchMedia("(prefers-reduced-motion: reduce)");

// One window, five things to lock. Scrolling picks the scene.
const PARTS = ["number", "page", "app", "function", "app"];
const scenes = $("#examples");
const mock = $("#window");
const cover = $(".cover");
const lines = document.querySelectorAll(".lines article");
let step = -1;
let scan = () => {};

function place() {
  const part = mock.querySelector(`[data-part="${PARTS[step]}"]`);
  const box = { left: 0, top: 0, width: mock.clientWidth, height: mock.clientHeight };
  if (part) {
    box.width = part.offsetWidth;
    box.height = part.offsetHeight;
    for (let element = part; element !== mock; element = element.offsetParent) {
      box.left += element.offsetLeft;
      box.top += element.offsetTop;
    }
  }
  for (const [name, value] of Object.entries(box)) cover.style[name] = `${value}px`;
}

function onScroll() {
  const { top, height } = scenes.getBoundingClientRect();
  const progress = -top / (height - innerHeight);
  scan(progress);
  const next = Math.max(0, Math.min(PARTS.length - 1, Math.floor(progress * PARTS.length)));
  if (next === step) return;
  step = next;
  scenes.dataset.step = String(step);
  for (const [index, line] of lines.entries()) line.classList.toggle("on", index === step);
  place();
}
addEventListener("scroll", onScroll, { passive: true });
// Also runs once at the start, right after the browser has laid out the page. Measuring earlier would
// make it lay out everything twice.
new ResizeObserver(() => {
  onScroll();
  place();
}).observe(mock);
// The drawings are further down, so they wait until the page is usable.
addEventListener("load", () => {
  setTimeout(async () => {
    // The fonts have arrived and may have moved the parts. `document.fonts.ready` would tell too, but
    // asking for it blocks the page until everything is laid out.
    place();
    ({ scan } = await import("./scenery.js"));
    onScroll();
  }, 300);
});

// The page and its source, locking and unlocking together while in view.
const gone = $("#gone");
let turn = 0;
new IntersectionObserver(
  ([entry]) => {
    clearInterval(turn);
    if (!entry.isIntersecting || calm.matches) return;
    gone.dataset.locked = "no";
    turn = setInterval(() => {
      gone.dataset.locked = gone.dataset.locked === "yes" ? "no" : "yes";
    }, 2600);
  },
  { threshold: 0.4 },
).observe(gone);

const OURS = /(\*lock|\bLock\b)/;
const tabs = samples.map(({ name, code }) => {
  const tab = Object.assign(document.createElement("button"), {
    type: "button",
    textContent: name,
  });
  tab.addEventListener("click", () => show(tab, code));
  return tab;
});
$("#frameworks").append(...tabs);
function show(chosen, code) {
  for (const tab of tabs) tab.ariaPressed = String(tab === chosen);
  // Splitting on a group keeps the matches, so every second part is one of our names.
  const parts = code.split(OURS).map((text, index) => {
    return index % 2 ? Object.assign(document.createElement("b"), { textContent: text }) : text;
  });
  $("#sample").replaceChildren(...parts);
}
show(tabs[0], samples[0].code);

$("#theme").addEventListener("click", () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  localStorage.setItem("starlight-theme", root.dataset.theme);
  dispatchEvent(new Event("themechange"));
});

for (const button of document.querySelectorAll("[data-copy]")) {
  const label = button.querySelector("span");
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(button.querySelector("code").textContent);
      label.textContent = "Copied";
    } catch {
      label.textContent = "Not copied";
    }
    setTimeout(() => {
      label.textContent = "Copy";
    }, 1600);
  });
}
