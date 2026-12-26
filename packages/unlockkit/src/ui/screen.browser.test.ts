import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { UnlockError } from "../core/errors.ts";
import { mountScreen, type Screen, type ScreenState } from "./screen.ts";

let container: HTMLElement;
let screen: Screen;

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  screen = mountScreen(container);
});

afterEach(() => {
  screen.destroy();
  container.remove();
});

const state = (changes: Partial<ScreenState>): ScreenState => ({
  status: "locked",
  error: null,
  attempts: 0,
  canRecover: false,
  setup: vi.fn(),
  unlock: vi.fn(),
  recover: vi.fn(),
  ...changes,
});
const button = (name: string) =>
  [...container.querySelectorAll("button")].find((b) => !b.hidden && b.textContent === name);
const status = () => container.querySelector('[role="status"]')?.textContent;

test("locked: explains, and unlocks on a click", () => {
  const locked = state({});
  screen.update(locked, { page: false });

  expect(container.querySelector(".uk-screen")?.getAttribute("aria-labelledby")).toBe(
    container.querySelector("h2")?.id,
  );
  expect(container.querySelector("h2")?.textContent).toBe("Unlock to continue");
  button("Unlock")?.click();
  expect(locked.unlock).toHaveBeenCalledOnce();
  expect(button("Can't unlock? Sign in again")).toBeUndefined();
});

test("setup: sets up on a click", () => {
  const setup = state({ status: "setup" });
  screen.update(setup, { page: false });
  button("Set up")?.click();

  expect(setup.setup).toHaveBeenCalledOnce();
  expect(setup.unlock).not.toHaveBeenCalled();
});

test("verifying: announces it, ignores clicks and keeps keyboard focus", () => {
  screen.update(state({}), { page: false });
  button("Unlock")?.focus();
  const verifying = state({ status: "verifying" });
  screen.update(verifying, { page: false });
  button("Unlock")?.click();

  expect(status()).toBe("Waiting for your device…");
  expect(verifying.unlock).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(button("Unlock"));
});

test("setup keeps its own wording while the prompt is open", () => {
  screen.update(state({ status: "setup" }), { page: false });
  screen.update(state({ status: "verifying" }), { page: false });

  expect(container.querySelector("h2")?.textContent).toBe("Set up unlock");
  expect(button("Set up")).toBeDefined();
});

describe("recovery", () => {
  test("is offered with the failure", () => {
    const failed = state({ attempts: 2, canRecover: true });
    screen.update(failed, { page: false });
    button("Can't unlock? Sign in again")?.click();

    expect(status()).toBe("That didn't work. Try again.");
    expect(failed.recover).toHaveBeenCalledOnce();
  });

  test("an app without recovery says so", () => {
    screen.update(state({ status: "unsupported", canRecover: true, recover: undefined }), {
      page: false,
    });

    expect(button("Unlock")).toBeUndefined();
    expect(status()).toMatch(/no other way to sign in/);
    expect(container.querySelector(".uk-hint")?.textContent).toBe("");
  });

  test("a failed recovery is announced", () => {
    const error = new UnlockError("unknown", "Recovery failed.");
    screen.update(state({ status: "unsupported", canRecover: true, error }), { page: false });

    expect(status()).toBe("That didn't work. Try again.");
  });

  test("a damaged setup offers only recovery, also after a failure", () => {
    screen.update(state({ canRecover: true }), { page: false });
    expect(button("Unlock")).toBeUndefined();
    screen.update(state({ canRecover: true, attempts: 1 }), { page: false });

    expect(button("Unlock")).toBeUndefined();
    expect(button("Can't unlock? Sign in again")).toBeDefined();
  });
});

test("custom text replaces defaults and is never read as HTML", () => {
  screen.update(state({}), { page: false, text: { lockedTitle: "<b>Salary</b>" } });

  expect(container.querySelector("h2")?.textContent).toBe("<b>Salary</b>");
  expect(button("Unlock")).toBeDefined();
});

test("a page lock moves focus to its heading once, a section lock never does", () => {
  screen.update(state({}), { page: false });
  expect(document.activeElement).toBe(document.body);

  screen.update(state({}), { page: true });
  expect(document.activeElement).toBe(container.querySelector("h2"));
  button("Unlock")?.focus();
  screen.update(state({ attempts: 1 }), { page: true });
  expect(document.activeElement).toBe(button("Unlock"));

  const { width, height } = container.querySelector(".uk-screen")?.getBoundingClientRect() ?? {};
  expect([width, height]).toEqual([document.documentElement.clientWidth, window.innerHeight]);
});

test("a page lock keeps the keyboard inside and stays on Escape", async () => {
  const outside = document.createElement("button");
  document.body.append(outside);
  screen.update(state({}), { page: true });
  await userEvent.keyboard("{Escape}{Escape}");
  await vi.waitFor(() => expect(container.querySelector("dialog:modal")).not.toBeNull());

  outside.focus();
  expect(document.activeElement).not.toBe(outside);
  screen.update(state({}), { page: false });
  outside.focus();
  expect(document.activeElement).toBe(outside);
  outside.remove();
});

test("a page lock can be unlocked with the mouse above another library's open dialog", async () => {
  const dismiss = vi.fn();
  document.body.style.pointerEvents = "none";
  document.addEventListener("pointerdown", dismiss);
  const current = state({});
  screen.update(current, { page: true });

  await userEvent.click(button("Unlock") as HTMLElement, { timeout: 1000 });
  document.removeEventListener("pointerdown", dismiss);
  document.body.style.pointerEvents = "";
  expect(current.unlock).toHaveBeenCalledOnce();
  expect(dismiss).not.toHaveBeenCalled();
});

test("a page lock that is not visible does not block the page", async () => {
  const outside = document.createElement("button");
  document.body.append(outside);
  screen.update(state({}), { page: true });
  container.style.display = "none";
  await vi.waitFor(() => {
    outside.focus();
    expect(document.activeElement).toBe(outside);
  });

  container.style.display = "";
  await vi.waitFor(() => expect(container.querySelector("dialog:modal")).not.toBeNull());
  outside.remove();
});

test("a page lock fills the viewport inside a transformed parent", () => {
  container.style.cssText = "transform: scale(1); width: 200px";
  screen.update(state({}), { page: true });

  expect(container.querySelector(".uk-screen")?.getBoundingClientRect().height).toBe(
    window.innerHeight,
  );
});

test("theme variables apply", () => {
  container.style.setProperty("--uk-bg", "rgb(1, 2, 3)");
  screen.update(state({}), { page: false });

  const section = container.querySelector(".uk-screen") as HTMLElement;
  expect(getComputedStyle(section).backgroundColor).toBe("rgb(1, 2, 3)");
});

test("destroy removes everything", () => {
  screen.update(state({}), { page: false });
  screen.destroy();

  expect(container.childNodes.length).toBe(0);
});
