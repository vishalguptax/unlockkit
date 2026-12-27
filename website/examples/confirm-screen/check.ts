import { expect } from "vitest";
import type { Page } from "../page.ts";

export async function check(page: Page): Promise<void> {
  await page.click("Delete project");
  await page.sees("This cannot be undone.");
  await page.click("Go back");
  await page.settle();
  expect(page.text()).not.toContain("Project deleted");

  // Nobody has set up unlock yet, so approving does that first.
  await page.click("Delete project");
  await page.click("Set up and continue");
  await page.sees("Project deleted");

  await page.click("Delete project");
  await page.click("Delete");
  await page.settle();
  expect(document.querySelector("dialog")).toBeNull();
}
