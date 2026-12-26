import { expect } from "vitest";
import type { Page } from "../page.ts";

export async function check(page: Page): Promise<void> {
  await page.sees("Show balance");
  expect(page.text()).toContain("Savings");
  expect(page.text()).not.toContain("Set up unlock");
  expect(document.body.innerHTML).not.toContain("2,84,650");
  await page.click("Show balance");
  await page.sees("₹2,84,650");
  expect(page.text()).not.toContain("Show balance");

  await page.wait(301);
  await page.sees("Show balance");
  expect(document.body.innerHTML).not.toContain("2,84,650");
  await page.click("Show balance");
  await page.sees("₹2,84,650");
}
