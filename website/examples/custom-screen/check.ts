import { expect } from "vitest";
import type { Page } from "../page.ts";

export async function check(page: Page): Promise<void> {
  const isHidden = () => expect(document.body.innerHTML).not.toContain("2,84,650");

  await page.sees("Set up unlock");
  const screen = document.querySelector(".unlock");
  expect(screen && getComputedStyle(screen).borderRadius).toBe("28px");
  expect(document.querySelector(".uk-screen")).toBeNull();
  isHidden();

  page.device.behavior = "cancel";
  await page.click("Set up");
  await page.sees("That didn't work. Try again.");
  isHidden();

  page.device.behavior = "approve";
  await page.click("Set up");
  await page.sees("₹2,84,650");

  await page.wait(301);
  await page.sees("Welcome back");
  isHidden();

  // Two failures bring the way out.
  page.device.behavior = "cancel";
  await page.click("Unlock");
  await page.sees("That didn't work. Try again.");
  expect(page.text()).not.toContain("Sign in another way");
  await page.click("Unlock");
  await page.sees("Sign in another way");
  isHidden();

  page.device.behavior = "approve";
  await page.click("Unlock");
  await page.sees("₹2,84,650");
}
