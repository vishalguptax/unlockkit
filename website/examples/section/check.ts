import { expect } from "vitest";
import type { Page } from "../page.ts";

export async function check(page: Page): Promise<void> {
  await page.sees("Set up unlock");
  expect(page.text()).toContain("Savings");
  expect(document.body.innerHTML).not.toContain("2,84,650");
  await page.click("Set up");
  await page.sees("₹2,84,650");
}
