import { expect } from "vitest";
import type { Page } from "../page.ts";

/** A test cannot switch tabs, so this reports what the browser would. */
function setTab(visibility: DocumentVisibilityState): void {
  Object.defineProperty(document, "visibilityState", { value: visibility, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
}

export async function check(page: Page): Promise<void> {
  await page.click("Set up");
  await page.sees("4471");
  try {
    setTab("hidden");
    // The content is gone before the user comes back.
    await page.sees("Unlock to continue");
    expect(document.body.innerHTML).not.toContain("4471");
    setTab("visible");
    await page.settle();
    expect(document.body.innerHTML).not.toContain("4471");
  } finally {
    Reflect.deleteProperty(document, "visibilityState");
  }
  await page.click("Unlock");
  await page.sees("4471");
}
