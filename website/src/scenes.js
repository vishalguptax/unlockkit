import { samples, secrets, steps } from "./content.js";

const $ = (selector) => document.querySelector(selector);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
function create(tag, properties = {}, ...children) {
  const element = Object.assign(document.createElement(tag), properties);
  element.append(...children);
  return element;
}

// The lock that travels over the mock app
const mock = $("#mock");
const frame = $(".frame");
let current = -1;
let clock = 0;

function place(index) {
  const { part } = steps[index];
  const inset = part === "app" ? -5 : 0;
  // Offsets, not bounding boxes, because the mock is rotated.
  let element = part === "app" ? null : mock.querySelector(`[data-part="${part}"]`);
  const size = element
    ? { w: element.offsetWidth, h: element.offsetHeight }
    : { w: mock.offsetWidth, h: mock.offsetHeight };
  let [left, top] = [inset, inset];
  while (element && element !== mock) {
    left += element.offsetLeft;
    top += element.offsetTop;
    element = element.offsetParent;
  }
  for (const [name, value] of Object.entries({ l: left, t: top, ...size })) {
    frame.style.setProperty(`--${name}`, `${value}px`);
  }
  frame.style.setProperty("--eye", Math.round(Math.min(size.h, size.w) * 0.62));
}

function show(index) {
  if (index === current) return;
  current = index;
  mock.dataset.step = String(index);
  $(".stage").dataset.step = String(index);
  for (const [i, row] of rows.entries()) row.classList.toggle("on", i === index);
  clearInterval(clock);
  frame.classList.remove("open");
  place(index);
  if (index !== 5) return;
  // Two minutes in two seconds, then the shutter falls.
  const time = $(".clock em");
  let left = 120;
  frame.classList.add("open");
  clock = setInterval(() => {
    left = Math.max(0, left - (calm.matches ? 120 : 3));
    time.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    $(".clock").style.setProperty("--spent", 1 - left / 120);
    if (left > 0) return;
    clearInterval(clock);
    frame.classList.remove("open");
  }, 50);
}

const rows = steps.map(({ title, text, code, part }) => {
  const row = create(
    "article",
    { className: "step" },
    create("h3", { textContent: title }),
    create("p", { textContent: text }),
    create("pre", {}, create("code", { textContent: code })),
  );
  if (part === "action") row.append(create("div", { id: "confirm-demo" }));
  return row;
});
if (matchMedia("(max-width: 860px)").matches) $(".anything").append(...rows);
else $("#steps").append(...rows);

const middle = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries)
      if (isIntersecting) show(rows.indexOf(target));
  },
  { rootMargin: "-52% 0px -47% 0px" },
);
for (const row of rows) middle.observe(row);
new ResizeObserver(() => current >= 0 && place(current)).observe(mock);
document.fonts.ready.then(() => show(Math.max(0, current)));

// The wall: whatever the eye comes close to is already shut
const wall = $("#wall");
const gaze = $("#gaze");
const cards = secrets.map(([label, secret]) =>
  create(
    "div",
    { className: "secret" },
    create("span", { textContent: label }),
    create("b", { textContent: secret }),
  ),
);
$("#secrets").append(...cards);
const aim = { x: 300, y: 500 };
const at = { x: 300, y: 500 };
let isPointing = false;
let isWallVisible = false;
wall.addEventListener("pointermove", ({ clientX, clientY, pointerType }) => {
  isPointing = pointerType === "mouse";
  const box = wall.getBoundingClientRect();
  Object.assign(aim, { x: clientX - box.left, y: clientY - box.top });
});
wall.addEventListener("pointerleave", () => {
  isPointing = false;
});
function watch(now) {
  if (!isWallVisible) return;
  const grid = $("#secrets");
  if (!isPointing && !calm.matches) {
    // Nobody is steering, so the eye wanders over the secrets by itself.
    aim.x = grid.offsetLeft + grid.offsetWidth * (0.5 + 0.44 * Math.sin(now / 1900));
    aim.y = grid.offsetTop + grid.offsetHeight * (0.5 + 0.4 * Math.sin(now / 1270));
  }
  at.x += (aim.x - at.x) * 0.16;
  at.y += (aim.y - at.y) * 0.16;
  gaze.style.setProperty("--gx", at.x.toFixed(1));
  gaze.style.setProperty("--gy", at.y.toFixed(1));
  const near = [at, aim];
  for (const card of cards) {
    const isClose = near.some(({ x, y }) => {
      const dx = Math.max(card.offsetLeft - x, 0, x - card.offsetLeft - card.offsetWidth);
      const dy = Math.max(card.offsetTop - y, 0, y - card.offsetTop - card.offsetHeight);
      return Math.hypot(dx, dy) < 74;
    });
    card.classList.toggle("shut", isClose);
  }
  requestAnimationFrame(watch);
}
new IntersectionObserver(([entry]) => {
  const wasVisible = isWallVisible;
  isWallVisible = entry.isIntersecting;
  if (isWallVisible && !wasVisible) requestAnimationFrame(watch);
}).observe(wall);

// Framework tabs
const tabs = samples.map(({ name, code }, index) => {
  const tab = create("button", { type: "button", role: "tab", textContent: name });
  tab.addEventListener("click", () => select(index));
  tab.addEventListener("keydown", ({ key }) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[key];
    if (step) select((index + step + samples.length) % samples.length).focus();
  });
  $("#tabs").append(tab);
  return { tab, code };
});
function select(index) {
  tabs.forEach(({ tab }, i) => {
    tab.ariaSelected = String(i === index);
    tab.tabIndex = i === index ? 0 : -1;
  });
  $("#sample").textContent = tabs[index].code;
  return tabs[index].tab;
}
select(0);

for (const button of document.querySelectorAll("[data-copy]")) {
  const label = button.querySelector("span");
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      label.textContent = "Copied";
    } catch {
      label.textContent = "Select and copy";
    }
    setTimeout(() => {
      label.textContent = "Copy";
    }, 1600);
  });
}
