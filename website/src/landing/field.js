// The dots behind the demo. A wave runs out from the card each time it locks or unlocks, and the
// dots near the pointer light up. The style sheet draws the dots at rest, so that the canvas, which
// is slow to start, is not needed while the page loads.
const GAP = 22;
const DURATION = 1500;
const canvas = document.querySelector("#field");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
let context = null;
let start = Number.NEGATIVE_INFINITY;
let isRunning = false;
const pointer = { x: -999, y: -999 };

function resize() {
  const scale = Math.min(2, devicePixelRatio);
  canvas.width = canvas.clientWidth * scale;
  canvas.height = canvas.clientHeight * scale;
  context.setTransform(scale, 0, 0, scale, 0, 0);
}

function draw() {
  if (!context) {
    context = canvas.getContext("2d");
    resize();
    new ResizeObserver(resize).observe(canvas);
  }
  const { clientWidth: width, clientHeight: height } = canvas;
  const progress = Math.min(1, (performance.now() - start) / DURATION);
  const card = document.querySelector("#app").getBoundingClientRect();
  const box = canvas.getBoundingClientRect();
  const x0 = card.left - box.left + card.width / 2;
  const y0 = card.top - box.top + card.height / 2;
  const front = progress * Math.hypot(width, height);
  context.clearRect(0, 0, width, height);
  context.fillStyle = getComputedStyle(canvas).color;
  for (let y = GAP / 2; y < height; y += GAP) {
    for (let x = GAP / 2; x < width; x += GAP) {
      const distance = Math.abs(Math.hypot(x - x0, y - y0) - front);
      const wave = progress < 1 ? Math.max(0, 1 - distance / 130) * (1 - progress * 0.6) : 0;
      const near = Math.max(0, 1 - Math.hypot(x - pointer.x, y - pointer.y) / 150) * 0.7;
      const lift = Math.max(wave, near);
      if (lift === 0) continue;
      context.globalAlpha = 0.24 + lift * 0.76;
      context.beginPath();
      context.arc(x, y, 1.3 + lift * 3.2, 0, Math.PI * 2);
      context.fill();
    }
  }
  isRunning = progress < 1;
  if (isRunning) requestAnimationFrame(draw);
}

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
