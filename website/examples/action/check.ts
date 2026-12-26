import { expect } from "vitest";
import type { Page } from "../page.ts";

export async function check(page: Page): Promise<void> {
  await page.click("Delete project");
  await page.click("Cancel");
  await page.settle();
  expect(page.text()).not.toContain("Project deleted");

  // Nobody has set up unlock yet, so the dialog offers that first.
  await page.click("Delete project");
  await page.click("Set up");
  await page.sees("Project deleted");

  await page.click("Delete project");
  await page.sees("Delete this project?");
  await page.click("Delete");
}
