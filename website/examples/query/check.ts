import type { Page } from "../page.ts";

export async function check(page: Page): Promise<void> {
  await page.click("Set up");
  await page.sees("Loading your salary");
  await page.sees("Net pay: ₹84,500");
  await page.wait(310);
  await page.sees("Unlock to continue");
  // Data left in the cache would show at once, without loading.
  await page.click("Unlock");
  await page.sees("Loading your salary");
  await page.sees("Net pay: ₹84,500");
}
