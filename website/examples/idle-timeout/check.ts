import { expect } from "vitest";
import type { Page } from "../page.ts";

export async function check(page: Page): Promise<void> {
  await page.click("Set up");
  await page.sees("€4,120");
  await page.wait(110);
  expect(page.text()).toContain("€4,120");
  await page.wait(15);
  await page.sees("Unlock to continue");
  expect(page.text()).not.toContain("€4,120");
  expect(page.text()).toContain("Payroll");
  await page.click("Unlock");
  await page.sees("€4,120");
}
