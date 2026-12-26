import { expect } from "vitest";
import type { Page } from "../page.ts";

async function signIn(page: Page, password: string): Promise<void> {
  const input = document.querySelector<HTMLInputElement>("input[name=password]");
  if (!input) throw new Error("There is no password field");
  input.value = password;
  await page.click("Sign in");
}

export async function check(page: Page): Promise<void> {
  const isHidden = () => expect(document.body.innerHTML).not.toContain("O negative");

  await page.click("Set up");
  await page.sees("O negative");
  await page.wait(301);
  await page.sees("Unlock to continue");

  // A cancelled prompt and a deleted passkey look the same to the page.
  page.device.behavior = "cancel";
  await page.click("Unlock");
  await page.sees("That didn't work. Try again.");
  expect(page.text()).not.toContain("Sign in again");
  await page.click("Unlock");
  await page.click("Can't unlock? Sign in again");
  await page.sees("Password");
  isHidden();

  await signIn(page, "wrong");
  await page.sees("Wrong password");
  isHidden();

  // The login removes the old setup, and does not open the content by itself.
  await signIn(page, "demo");
  await page.sees("Set up unlock");
  isHidden();
  page.device.behavior = "approve";
  await page.click("Set up");
  await page.sees("O negative");
}
