// Quiet drawings behind the screens. Each one shows something about the lock.
const SVG = "http://www.w3.org/2000/svg";
const calm = matchMedia("(prefers-reduced-motion: reduce)");

function path(d, svg) {
  const line = document.createElementNS(SVG, "path");
  line.setAttribute("d", d);
  svg.append(line);
  return line;
}

// A fingerprint: uneven rings with gaps. A narrow band of light passes over it as the visitor scrolls.
const RIDGES = 15;
function drawPrint(svg, count, gap) {
  return Array.from({ length: count }, (_, index) => {
    const radius = 30 + index * gap;
    const points = Array.from({ length: 121 }, (_, step) => {
      const angle = (step / 120) * Math.PI * 2;
      const bend =
        1 + 0.07 * Math.sin(2 * angle - index * 0.24) + 0.03 * Math.sin(3 * angle + index * 0.6);
      const x = 600 + Math.cos(angle) * radius * bend * 1.05;
      const y = 600 + Math.sin(angle) * radius * bend * 1.12;
      return `${x.toFixed(1)} ${y.toFixed(1)}`;
    });
    const ridge = path(`M${points.join("L")}`, svg);
    ridge.style.strokeDasharray = `${240 + ((index * 67) % 310)} 26 ${120 + ((index * 41) % 190)} 22`;
    ridge.style.strokeDashoffset = String(index * 83);
    ridge.style.setProperty("--i", index);
    return ridge;
  });
}
const ridges = drawPrint(document.querySelector("#print"), RIDGES, 38);
// The same print inside the locked demo.
drawPrint(document.querySelector("#touch"), 14, 40);

export function scan(progress) {
  // The innermost rings are behind the window, so the light starts further out.
  const front = 5 + Math.max(0, Math.min(1, progress)) * (RIDGES - 5);
  for (const [index, ridge] of ridges.entries()) {
    ridge.classList.toggle("lit", Math.abs(index - front) < 0.9);
  }
}

// Keyholes inside keyholes, like looking down a corridor.
const keyhole = document.querySelector("#keyhole");
for (let index = 0; index < 5; index++) {
  const size = 70 + index * 78;
  const foot = size * 1.9;
  const hip = size * 0.62;
  path(
    `M${600 - size * 0.95} ${500 + foot}L${600 - hip} ${500 + size * 0.78}A${size} ${size} 0 1 1 ${600 + hip} ${500 + size * 0.78}L${600 + size * 0.95} ${500 + foot}`,
    keyhole,
  ).style.setProperty("--i", index);
}

// Private characters float around the page, and leave when it locks.
const canvas = document.querySelector("#letters");
const context = canvas.getContext("2d");
const section = document.querySelector("#gone");
const TEXT = "$48,210.77Friday<p>Balance</p>€18,240";
const letters = Array.from({ length: 44 }, (_, index) => ({
  text: TEXT[(index * 7) % TEXT.length],
  // Fixed steps spread the letters evenly without a visible grid.
  x: (index * 0.5698) % 1,
  y: (index * 0.7549) % 1,
  size: 14 + ((index * 13) % 22),
  phase: index * 1.7,
}));
let shown = 0;
let isVisible = false;

function drawLetters(now) {
  const { clientWidth: width, clientHeight: height } = canvas;
  shown += ((section.dataset.locked === "no" ? 1 : 0) - shown) * 0.07;
  context.clearRect(0, 0, width, height);
  const { color, fontFamily: font } = getComputedStyle(canvas);
  context.fillStyle = color;
  for (const { text, x, y, size, phase } of letters) {
    const away = (1 - shown) * 90;
    const left = x * width + Math.sign(x - 0.5) * away;
    const top = y * height + Math.sin(now / 1800 + phase) * 9 - away;
    context.globalAlpha = shown * 0.26;
    context.font = `${size}px ${font}`;
    context.fillText(text, left, top);
  }
  if (isVisible) requestAnimationFrame(drawLetters);
}

new ResizeObserver(() => {
  const scale = Math.min(2, devicePixelRatio);
  canvas.width = canvas.clientWidth * scale;
  canvas.height = canvas.clientHeight * scale;
  context.setTransform(scale, 0, 0, scale, 0, 0);
}).observe(canvas);
new IntersectionObserver(([entry]) => {
  const wasVisible = isVisible;
  isVisible = entry.isIntersecting && !calm.matches;
  if (isVisible && !wasVisible) requestAnimationFrame(drawLetters);
}).observe(canvas);
