import { afterEach, beforeEach, expect, test } from "vitest";
import { showDialog } from "./dialog.ts";
import { mountScreen, type Screen } from "./screen.ts";

const RESET = `
  *, ::before, ::after { margin: 0; padding: 0; border: 0 solid; }
  button, [type="button"] { background-color: transparent; color: inherit; padding: 0; width: 100%; }
  h2 { font-size: inherit; font-weight: inherit; color: red; text-transform: uppercase; }
`;

let host: HTMLStyleElement;
let container: HTMLElement;
let screen: Screen;

beforeEach(() => {
  host = document.createElement("style");
  container = document.createElement("div");
  document.head.append(host);
  document.body.append(container);
  screen = mountScreen(container);
});
afterEach(() => {
  screen.destroy();
  document.body.replaceChildren();
  host.remove();
  document.documentElement.style.colorScheme = "";
});

function render(css = "") {
  host.textContent = css;
  screen.update(
    {
      status: "locked",
      error: null,
      attempts: 0,
      canRecover: false,
      setup: () => undefined,
      unlock: () => undefined,
      recover: undefined,
    },
    { page: false },
  );
  const styleOf = (selector: string) =>
    getComputedStyle(container.querySelector(selector) as Element);
  return {
    button: styleOf(".uk-button"),
    title: styleOf(".uk-title"),
    root: styleOf(".uk-screen"),
  };
}

/** Lets the browser convert any colour format, then applies the WCAG formula. */
function luminance(color: string): number {
  const context = new OffscreenCanvas(1, 1).getContext("2d");
  if (!context) throw new Error("No canvas");
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0, blue = 0] = [...context.getImageData(0, 0, 1, 1).data].map((value) => {
    const part = value / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
function contrast(a: string, b: string): number {
  const [low = 0, high = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

test("a host reset does not flatten the screen", () => {
  const { button, title, root } = render(RESET);

  expect(button.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
  expect(button.paddingLeft).toBe("20px");
  expect(Number.parseFloat(button.width)).toBeLessThan(200);
  expect([title.fontSize, title.textTransform, title.color]).toEqual(["20px", "none", root.color]);
});

test("a host reset does not move the dialog into the corner", () => {
  host.textContent = RESET;
  const request = { actionLabel: undefined, needsSetup: false, approve() {}, cancel() {} };
  const close = showDialog(document, { ...request, message: "Pay?" });
  const { left, right } = (document.querySelector("dialog") as Element).getBoundingClientRect();
  close();

  expect(Math.abs(left - (document.documentElement.clientWidth - right))).toBeLessThan(2);
  expect(left).toBeGreaterThan(0);
});

test.each([
  ["light", 1],
  ["dark", 0],
])("follows a %s page, not the system", (scheme, expected) => {
  document.documentElement.style.colorScheme = scheme;
  expect(luminance(render().root.backgroundColor)).toBeCloseTo(expected, 1);
});

test.each(["#2563eb", "#facc15", "#16a34a", "#7c3aed", "#dc2626", "#93c5fd", "#1e293b", "#777"])(
  "button text stays readable on the accent %s",
  (accent) => {
    container.style.setProperty("--uk-accent", accent);
    for (const scheme of ["light", "dark"]) {
      document.documentElement.style.colorScheme = scheme;
      const { button } = render();
      expect(contrast(button.color, button.backgroundColor)).toBeGreaterThanOrEqual(4.5);
    }
  },
);
