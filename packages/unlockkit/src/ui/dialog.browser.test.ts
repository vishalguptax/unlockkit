import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import type { ConfirmRequest } from "../core/confirm.ts";
import { showDialog } from "./dialog.ts";

afterEach(() => document.body.replaceChildren());

function open(changes: Partial<ConfirmRequest> = {}, ...rest: [object?, (() => () => void)?]) {
  const starter = document.createElement("button");
  document.body.append(starter);
  starter.focus();
  const request = {
    message: "Delete account?",
    actionLabel: undefined,
    needsSetup: false,
    approve: vi.fn(),
    cancel: vi.fn(),
    ...changes,
  };
  const close = showDialog(document, request, ...rest);
  const dialog = document.querySelector("dialog") as HTMLDialogElement;
  const button = (name: string) =>
    [...dialog.querySelectorAll("button")].find((b) => b.textContent === name);
  return { request, close, dialog, button, starter };
}

test("is a labelled modal that approves on a click", () => {
  const { request, dialog, button } = open({ actionLabel: "Delete" });

  expect(dialog.matches(":modal")).toBe(true);
  const label = document.getElementById(dialog.getAttribute("aria-labelledby") ?? "");
  expect(label?.textContent).toBe("Delete account?");
  button("Delete")?.click();
  expect(request.approve).toHaveBeenCalledOnce();
  expect(request.cancel).not.toHaveBeenCalled();
});

test("Escape and the cancel button cancel", async () => {
  const { request, button } = open();
  await userEvent.keyboard("{Escape}");
  expect(request.cancel).toHaveBeenCalledOnce();

  button("Cancel")?.click();
  expect(request.cancel).toHaveBeenCalledTimes(2);
});

test("starts at the message and announces that it waits", () => {
  const { dialog, button } = open({ message: "Long message. ".repeat(300) });
  expect(document.activeElement).toBe(dialog.querySelector("h2"));
  expect(dialog.scrollTop).toBeLessThan(40);

  button("Confirm")?.click();
  expect(dialog.querySelector('[role="status"]')?.textContent).toBe("Waiting for your device…");
});

test("offers setup when it is missing", () => {
  expect(open({ needsSetup: true, actionLabel: "Delete" }).button("Set up")).toBeDefined();
});

test("closing removes it, returns focus and does not cancel", async () => {
  const { request, close, dialog, starter } = open();
  close();
  await new Promise((resolve) => setTimeout(resolve, 20));

  expect(dialog.isConnected).toBe(false);
  expect(document.activeElement).toBe(starter);
  expect(request.cancel).not.toHaveBeenCalled();
});

test("custom content replaces the built-in content and is cleaned up", () => {
  const clean = vi.fn();
  const { close, dialog } = open({}, {}, () => clean);

  expect(dialog.childNodes.length).toBe(0);
  expect(dialog.getAttribute("aria-label")).toBe("Delete account?");
  close();
  expect(clean).toHaveBeenCalledOnce();
});

/** What Radix, Reka UI and Bits UI do to a page while one of their dialogs is open. */
function openOtherDialog() {
  const dismiss = vi.fn();
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    dismiss("Escape");
  };
  const onOutside = (event: Event) => dismiss(event.type);
  document.body.style.pointerEvents = "none";
  document.addEventListener("keydown", onKeyDown, { capture: true });
  for (const name of ["pointerdown", "focusin", "click"]) {
    document.addEventListener(name, onOutside);
  }
  onTestFinished(() => {
    document.body.style.pointerEvents = "";
    document.removeEventListener("keydown", onKeyDown, { capture: true });
    for (const name of ["pointerdown", "focusin", "click"]) {
      document.removeEventListener(name, onOutside);
    }
  });
  return dismiss;
}

test("works with the mouse above another library's dialog, and leaves that one open", async () => {
  const dismiss = openOtherDialog();
  const { request, button } = open();
  dismiss.mockClear();

  await userEvent.click(button("Confirm") as HTMLElement, { timeout: 1000 });
  expect(request.approve).toHaveBeenCalledOnce();
  expect(dismiss).not.toHaveBeenCalled();
});

test("Escape cancels only this dialog, and then belongs to the other one again", async () => {
  const dismiss = openOtherDialog();
  const { request, close } = open();
  dismiss.mockClear();

  await userEvent.keyboard("{Escape}");
  expect(request.cancel).toHaveBeenCalledOnce();
  expect(dismiss).not.toHaveBeenCalled();

  close();
  await userEvent.keyboard("{Escape}");
  expect(dismiss).toHaveBeenCalledWith("Escape");
});
