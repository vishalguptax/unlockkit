import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { createFakeAuthenticator, type FakeAuthenticator } from "unlockkit/testing";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { App } from "../section/react.tsx";

const button = (name: string) => page.getByRole("button", { name });
const balance = page.getByText(/2,84,650/);
let device: FakeAuthenticator;
let root: Root;

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["Date", "setTimeout", "clearTimeout"],
    shouldAdvanceTime: true,
  });
  device = createFakeAuthenticator();
  const container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  root.render(createElement(App));
});

afterEach(() => {
  root.unmount();
  device.restore();
  localStorage.clear();
  document.body.replaceChildren();
  vi.useRealTimers();
});

test("the balance shows after setup and hides after five idle minutes", async () => {
  await expect.element(button("Set up")).toBeVisible();
  await expect.element(balance).not.toBeInTheDocument();

  await button("Set up").click();
  await expect.element(balance).toBeVisible();

  await vi.advanceTimersByTimeAsync(5 * 60_000);
  await expect.element(button("Unlock")).toBeVisible();
  await expect.element(balance).not.toBeInTheDocument();
});

test("a cancelled prompt keeps the balance hidden", async () => {
  device.behavior = "cancel";
  await button("Set up").click();
  await expect.element(page.getByText("That didn't work. Try again.")).toBeVisible();
  await expect.element(balance).not.toBeInTheDocument();
});
