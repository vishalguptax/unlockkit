import { expect } from "vitest";
import type { Page } from "../page.ts";

export async function check(page: Page): Promise<void> {
  await page.sees("Lock status: setup");
  expect(document.body.innerHTML).not.toContain("net pay");
  await page.click("Set up");
  await page.sees("Priya's net pay: ₹84,500");
  await page.sees("Lock status: unlocked");

  await page.click("Hide payroll");
  await page.sees("Lock status: locked");
  expect(document.body.innerHTML).not.toContain("net pay");

  await page.click("Pay Priya");
  await page.click("Cancel");
  await page.sees("Nothing was paid");

  // Confirming an action does not open the lock.
  await page.click("Pay Priya");
  await page.click("Pay");
  await page.sees("Payment sent");
  expect(document.body.innerHTML).not.toContain("net pay");

  await page.click("Unlock");
  await page.sees("Priya's net pay: ₹84,500");

  // `after` comes from the app-wide settings.
  await page.wait(125);
  await page.sees("Lock status: locked");
  expect(document.body.innerHTML).not.toContain("net pay");
}
