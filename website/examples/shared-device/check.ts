import { expect } from "vitest";
import type { Page } from "../page.ts";

export async function check(page: Page): Promise<void> {
  await page.click("Set up");
  await page.sees("₹18,450");
  await page.click("Lock till");
  await page.sees("Unlock to continue");
  expect(document.body.innerHTML).not.toContain("1,284.50");
  await page.click("Unlock");
  await page.sees("₹18,450");

  // Irfan has his own setup, and Asha's content is gone.
  await page.click("Irfan");
  await page.sees("Set up unlock");
  expect(document.body.innerHTML).not.toContain("1,284.50");
  await page.click("Set up");
  await page.sees("₹12,300");

  // Coming back at once still asks, because switching locked it.
  await page.click("Asha");
  await page.sees("Unlock to continue");
  expect(document.body.innerHTML).not.toContain("1,284.50");
  await page.click("Unlock");
  await page.sees("₹18,450");

  await page.wait(31);
  await page.sees("Unlock to continue");
  await page.click("Unlock");
  await page.sees("₹18,450");

  // `maxAge` ends it after ten minutes, even while someone keeps using the till.
  for (let seconds = 0; seconds < 580; seconds += 20) {
    await page.wait(20);
    window.dispatchEvent(new Event("pointermove"));
  }
  expect(page.text()).toContain("₹18,450");
  await page.wait(20);
  window.dispatchEvent(new Event("pointermove"));
  await page.wait(5);
  await page.sees("Unlock to continue");
  expect(document.body.innerHTML).not.toContain("1,284.50");
}
