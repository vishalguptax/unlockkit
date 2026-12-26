import { expect, test } from "@playwright/test";
import { addDevice, collectProblems } from "./device.ts";

test("the server sends no locked content", async ({ request }) => {
  const html = await (await request.get("/")).text();

  expect(html).toContain("Accounts");
  expect(html).not.toContain("Balance");
});

test("hydrates without warnings, then sets up, locks and unlocks", async ({ page }) => {
  const problems = collectProblems(page);
  await addDevice(page);
  await page.goto("/");
  const balance = page.getByText("Balance: 1234");
  await page.getByRole("button", { name: "Set up" }).click();
  await expect(balance).toBeVisible();

  await page.getByRole("button", { name: "Lock now" }).click();
  await expect(balance).toHaveCount(0);
  await page.getByRole("button", { name: "Unlock" }).click();
  await expect(balance).toBeVisible();
  expect(problems).toEqual([]);
});
