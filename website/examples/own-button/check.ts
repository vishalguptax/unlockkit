import { expect } from "vitest";
import type { Page } from "../page.ts";

export async function check(page: Page): Promise<void> {
  page.device.behavior = "cancel";
  await page.click("Pay Priya ₹500");
  await page.sees("Not verified. Try again.");
  expect(page.text()).not.toContain("paid to Priya");

  page.device.behavior = "approve";
  await page.click("Pay Priya ₹500");
  await page.sees("₹500 paid to Priya");
  expect(document.querySelector("dialog")).toBeNull();
}
