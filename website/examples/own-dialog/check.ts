import { expect } from "vitest";
import type { Page } from "../page.ts";

export async function check(page: Page): Promise<void> {
  await page.click("Delete project");
  await page.click("Keep it");
  await page.settle();
  expect(page.text()).not.toContain("Project deleted");

  page.device.behavior = "cancel";
  await page.click("Delete project");
  await page.click("Delete");
  await page.sees("Not verified. Try again.");
  expect(page.text()).not.toContain("Project deleted");

  // Closing the dialog wins over an answer that arrives later.
  page.device.behavior = "approve";
  await page.click("Delete");
  await page.click("Keep it");
  await page.settle();
  expect(page.text()).not.toContain("Project deleted");

  await page.click("Delete project");
  await page.click("Delete");
  await page.sees("Project deleted");
  expect(document.querySelector("dialog[open]")).toBeNull();
}
