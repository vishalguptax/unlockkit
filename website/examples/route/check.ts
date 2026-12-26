import { expect } from "vitest";
import type { Page } from "../page.ts";

export async function check(page: Page): Promise<void> {
  await page.sees("Welcome back");
  await page.click("Payroll");
  await page.sees("Set up unlock");
  expect(document.body.innerHTML).not.toContain("4,120");
  await page.click("Set up");
  await page.sees("₹84,500");

  // Activity on another page keeps the lock open.
  await page.click("Home");
  await page.sees("Welcome back");
  expect(page.text()).not.toContain("₹84,500");
  await page.wait(200);
  window.dispatchEvent(new Event("pointermove"));
  await page.wait(200);
  await page.click("Payroll");
  await page.sees("₹84,500");

  // It also closes while the page stays open, which a router guard would miss.
  await page.wait(301);
  await page.sees("Unlock to continue");
  expect(document.body.innerHTML).not.toContain("4,120");
  await page.click("Home");
  await page.sees("Welcome back");
}
