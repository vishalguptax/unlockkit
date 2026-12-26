import { samples } from "./content.js";
import { connectScan } from "./try.js";

const $ = (selector) => document.querySelector(selector);
const calm = matchMedia("(prefers-reduced-motion: reduce)");

// The menu leaves while reading on, and comes back as soon as the visitor scrolls up.
const header = $("header");
let lastY = 0;
function onScroll() {
  const y = scrollY;
  if (Math.abs(y - lastY) < 6 && y > 10) return;
  header.dataset.at = y <= 10 ? "top" : y < lastY ? "shown" : "away";
  lastY = y;
}
addEventListener("scroll", onScroll, { passive: true });

// The drawings are further down, so they wait until the page is usable.
addEventListener("load", () => {
  setTimeout(async () => {
    const { scan } = await import("./scenery.js");
    connectScan(scan);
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
  let timer = 0;
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(button.querySelector("code").textContent);
      label.textContent = "Copied";
    } catch {
      label.textContent = "Failed";
    }
    clearTimeout(timer);
    timer = setTimeout(() => {
      label.textContent = "Copy";
    }, 1600);
  });
}
