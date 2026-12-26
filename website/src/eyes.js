// Every eye on the page looks at the visitor's pointer. When the pointer rests, the eyes drift to
// the most private thing in sight.
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const eyes = new Map();
const pointer = { x: innerWidth * 0.7, y: innerHeight * 0.5, at: 0 };
let isQueued = false;

const observer = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) eyes.set(target, isIntersecting);
  queue();
});
for (const eye of document.querySelectorAll(".eye")) observer.observe(eye);

function target() {
  if (performance.now() - pointer.at < 1500) return pointer;
  const secret = document.querySelector(".card");
  const box = secret?.getBoundingClientRect();
  if (!box || box.bottom < 0) return pointer;
  return { x: box.left + box.width * 0.4, y: box.top + box.height * 0.3 };
}

function look() {
  isQueued = false;
  const { x, y } = target();
  const moves = [];
  for (const [eye, isVisible] of eyes) {
    if (!isVisible) continue;
    const box = eye.getBoundingClientRect();
    const dx = x - (box.left + box.width / 2);
    const dy = y - (box.top + box.height / 2);
    const distance = Math.hypot(dx, dy) || 1;
    const reach = Math.min(1, distance / 90);
    moves.push([eye, (dx / distance) * reach, (dy / distance) * reach]);
  }
  for (const [eye, dx, dy] of moves) {
    eye.style.setProperty("--x", dx.toFixed(3));
    eye.style.setProperty("--y", dy.toFixed(3));
  }
}
function queue() {
  if (isQueued) return;
  isQueued = true;
  requestAnimationFrame(look);
}

addEventListener("pointermove", ({ clientX, clientY }) => {
  Object.assign(pointer, { x: clientX, y: clientY, at: performance.now() });
  queue();
});
addEventListener("scroll", queue, { passive: true });
setInterval(queue, 700);

const setLid = (eye, value) => eye.style.setProperty("--lid", value);
let lid = 0;
/** Closes the eyes in the first screen when there is nothing left to read. */
export function setBored(bored) {
  lid = bored ? 0.56 : 0;
  for (const eye of document.querySelectorAll(".hero .eye")) setLid(eye, lid);
}

function blink() {
  if (!calm.matches && !document.hidden) {
    const visible = [...eyes].filter(([, isVisible]) => isVisible).map(([eye]) => eye);
    const eye = visible[Math.floor(Math.random() * visible.length)];
    const pair = eye?.closest(".snoop")?.querySelectorAll(".eye") ?? (eye ? [eye] : []);
    for (const one of pair) {
      const before = one.closest(".hero") ? lid : 0;
      setLid(one, 1);
      setTimeout(() => setLid(one, one.closest(".hero") ? lid : before), 150);
    }
  }
  setTimeout(blink, 500 + Math.random() * 1500);
}
blink();
