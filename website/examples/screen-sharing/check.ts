import { expect } from "vitest";
import type { Page } from "../page.ts";

export async function check(page: Page): Promise<void> {
  await page.click("Set up");
  await page.sees("₹42,60,000");
  await page.click("Hide numbers");
  await page.sees("Unlock to continue");
  expect(document.body.innerHTML).not.toContain("412,300");
  expect(page.text()).toContain("Revenue this month");

  await page.click("Unlock");
  await page.sees("₹42,60,000");
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "l" }));
  await page.settle();
  expect(page.text()).toContain("₹42,60,000");
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "L", ctrlKey: true, shiftKey: true }));
  await page.sees("Unlock to continue");
  expect(document.body.innerHTML).not.toContain("412,300");
}
