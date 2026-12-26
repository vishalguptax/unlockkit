import { expect } from "vitest";
import type { Page } from "../page.ts";

export async function check(page: Page): Promise<void> {
  await page.sees("Set up unlock");
  expect(document.querySelector("dialog:modal")).not.toBeNull();
  expect(document.body.innerHTML).not.toContain("test results");
  await page.click("Set up");
  await page.sees("your test results");
  expect(document.querySelector("dialog:modal")).toBeNull();

  await page.wait(301);
  await page.sees("Unlock to continue");
  expect(document.querySelector("dialog:modal")).not.toBeNull();
  expect(document.body.innerHTML).not.toContain("test results");

  // Nobody may be stuck behind a full-screen lock.
  page.device.behavior = "cancel";
  await page.click("Unlock");
  await page.sees("That didn't work");
  await page.click("Unlock");
  await page.sees("Can't unlock? Sign in again");
  expect(document.body.innerHTML).not.toContain("test results");

  page.device.behavior = "approve";
  await page.click("Unlock");
  await page.sees("your test results");
}
