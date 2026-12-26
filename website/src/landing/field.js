// The dots behind the demo. A wave runs out from the card each time it locks or unlocks, and the
// dots near the pointer light up.
const GAP = 22;
const DURATION = 1500;
const canvas = document.querySelector("#field");
const context = canvas.getContext("2d");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
let start = Number.NEGATIVE_INFINITY;
let isRunning = false;
const pointer = { x: -999, y: -999 };

function draw() {
  const { clientWidth: width, clientHeight: height } = canvas;
  const progress = Math.min(1, (performance.now() - start) / DURATION);
  const card = document.querySelector("#app").getBoundingClientRect();
  const box = canvas.getBoundingClientRect();
  const x0 = card.left - box.left + card.width / 2;
  const y0 = card.top - box.top + card.height / 2;
  const front = progress * Math.hypot(width, height);
  context.clearRect(0, 0, width, height);
  const { color, caretColor } = getComputedStyle(canvas);
  for (let y = GAP / 2; y < height; y += GAP) {
    for (let x = GAP / 2; x < width; x += GAP) {
      const distance = Math.abs(Math.hypot(x - x0, y - y0) - front);
      const wave = progress < 1 ? Math.max(0, 1 - distance / 130) * (1 - progress * 0.6) : 0;
      const near = Math.max(0, 1 - Math.hypot(x - pointer.x, y - pointer.y) / 150) * 0.7;
      const lift = Math.max(wave, near);
      context.globalAlpha = 0.24 + lift * 0.76;
      // Grey at rest, blue only where the wave passes.
      context.fillStyle = lift > 0 ? color : caretColor;
      context.beginPath();
      context.arc(x, y, 1.3 + lift * 3.2, 0, Math.PI * 2);
      context.fill();
    }
  }
  isRunning = progress < 1;
  if (isRunning) requestAnimationFrame(draw);
}

function resize() {
  const scale = Math.min(2, devicePixelRatio);
  canvas.width = canvas.clientWidth * scale;
  canvas.height = canvas.clientHeight * scale;
  context.setTransform(scale, 0, 0, scale, 0, 0);
  if (!isRunning) draw();
}
new ResizeObserver(resize).observe(canvas);
addEventListener("themechange", draw);

export function ripple() {
  if (calm.matches) return;
  start = performance.now();
  if (!isRunning) draw();
}

canvas.parentElement.addEventListener("pointermove", ({ clientX, clientY, pointerType }) => {
  if (pointerType !== "mouse" || calm.matches) return;
  const box = canvas.getBoundingClientRect();
  Object.assign(pointer, { x: clientX - box.left, y: clientY - box.top });
  if (!isRunning) {
    isRunning = true;
    requestAnimationFrame(draw);
  }
});
