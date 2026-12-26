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
  // Below zero no light passes.
  const front = progress < 0 ? -RIDGES : 5 + Math.max(0, Math.min(1, progress)) * (RIDGES - 5);
  for (const [index, ridge] of ridges.entries()) {
    ridge.classList.toggle("lit", Math.abs(index - front) < 0.9);
  }
}

// A sikku kolam: lines that loop around a diamond of dots, as drawn at doorsteps in South India.
const kolam = document.querySelector("#kolam");
const REACH = 4;
const STEP = 125;
const SIDES = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
const isDot = (x, y) => Math.abs(x) + Math.abs(y) <= REACH;

/** Follows one line from the middle between two dots, until it is back at its start. */
function traceLoop(startX, startY, startSide, used) {
  let [x, y, side, turn] = [startX, startY, startSide, 1];
  const at = (dx, dy) => `${600 + (x + dx / 2) * STEP} ${600 + (y + dy / 2) * STEP}`;
  let d = `M${at(...SIDES[side])}`;
  while (!used.has(`${x},${y},${side},${turn}`)) {
    used.add(`${x},${y},${side},${turn}`);
    let next = side;
    do next = (next + turn + 4) % 4;
    while (!isDot(x + SIDES[next][0], y + SIDES[next][1]));
    // The same line walked the other way.
    used.add(`${x},${y},${next},${-turn}`);
    // Straight to the ring around the dot, along the ring, and straight on.
    const corner = (from, to) => [
      (SIDES[from][0] + SIDES[to][0]) / 2,
      (SIDES[from][1] + SIDES[to][1]) / 2,
    ];
    const quarters = (((next - side) * turn + 3) % 4) + 1;
    d += `L${at(...corner(side, (side + turn + 4) % 4))}`;
    const radius = (STEP / 2) * Math.SQRT1_2;
    const end = corner(next, (next - turn + 4) % 4);
    if (quarters > 1)
      d += `A${radius} ${radius} 0 ${quarters > 3 ? 1 : 0} ${turn > 0 ? 1 : 0} ${at(...end)}`;
    d += `L${at(...SIDES[next])}`;
    x += SIDES[next][0];
    y += SIDES[next][1];
    side = (next + 2) % 4;
    turn = -turn;
  }
  return d;
}

const used = new Set();
for (let y = -REACH; y <= REACH; y++) {
  for (let x = -REACH; x <= REACH; x++) {
    if (!isDot(x, y)) continue;
    path(`M${600 + x * STEP} ${600 + y * STEP}h0`, kolam).setAttribute("class", "dot");
    for (const [side, [dx, dy]] of SIDES.entries()) {
      if (!isDot(x + dx, y + dy) || used.has(`${x},${y},${side},1`)) continue;
      const line = path(traceLoop(x, y, side, used), kolam);
      line.setAttribute("class", "line");
      line.setAttribute("pathLength", "1");
    }
  }
}
new IntersectionObserver(([entry]) => kolam.classList.toggle("drawn", entry.isIntersecting), {
  threshold: 0.15,
}).observe(kolam);

// Private characters float around the page, and leave when it locks.
const canvas = document.querySelector("#letters");
const context = canvas.getContext("2d");
const section = document.querySelector("#gone");
const TEXT = "₹4,82,100अकगमഅതఅకতকঅ<p>₹2,84,650</p>";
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
