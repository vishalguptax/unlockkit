import { expect } from "vitest";
import type { Page } from "../page.ts";

export async function check(page: Page): Promise<void> {
  const html = () => document.body.innerHTML;

  await page.click("Meera");
  await page.click("Set up");
  await page.sees("Ask for a raise");
  await page.click("Log out");
  await page.sees("Who is signing in?");
  expect(html()).not.toContain("Ask for a raise");

  // Rohan has no setup yet, and Meera's does not open anything for him.
  await page.click("Rohan");
  await page.sees("Set up unlock");
  await page.click("Set up");
  await page.sees("Surprise for Amma");
  expect(html()).not.toContain("Ask for a raise");
  await page.click("Log out");

  // Meera's setup is still there, and logging out has closed it.
  await page.click("Meera");
  await page.sees("Unlock to continue");
  expect(html()).not.toContain("Ask for a raise");
  await page.click("Unlock");
  await page.sees("Ask for a raise");

  const keys = Object.keys(localStorage).sort();
  expect(keys).toEqual([
    "unlockkit:v1:user-81:activity",
    "unlockkit:v1:user-81:credential",
    "unlockkit:v1:user-81:session",
    "unlockkit:v1:user-94:activity",
    "unlockkit:v1:user-94:credential",
  ]);
  expect(JSON.stringify(localStorage)).not.toMatch(/Meera|Rohan/);
}
