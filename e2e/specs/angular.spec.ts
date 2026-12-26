import { expect, test } from "@playwright/test";
import { addDevice, collectProblems } from "./device.ts";

test("the server sends no locked content", async ({ request }) => {
  const html = await (await request.get("/")).text();

  expect(html).toContain("Accounts");
  expect(html).toContain('aria-busy="true"');
  expect(html).toContain("ng-server-context");
  expect(html).not.toContain("Balance");
  expect(html).not.toContain("1234");
  expect(html).not.toContain("Note");
});

test("hydrates without warnings, then sets up, locks and unlocks", async ({ page }) => {
  const problems = collectProblems(page);
  await addDevice(page);
  await page.goto("/");
  const balance = page.getByText("Balance: 1234");
  const note = page.getByLabel("Note");
  await expect(page.getByText("Note is setup")).toBeVisible();
  await page.getByRole("button", { name: "Set up" }).click();
  await expect(balance).toBeVisible();
  await note.fill("draft");

  await page.getByRole("button", { name: "Lock now" }).click();
  await expect(balance).toHaveCount(0);
  await expect(note).toBeHidden();
  await expect(page.getByText("Note is locked")).toBeVisible();
  await page.getByRole("button", { name: "Unlock" }).click();
  await expect(balance).toBeVisible();
  await expect(note).toHaveValue("draft");
  await expect(page.getByLabel("Status")).toHaveText("unlocked");

  await page.getByRole("button", { name: "Pay" }).click();
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByLabel("Answer")).toHaveText("true");
  expect(problems).toEqual([]);
});

test("a reload keeps the lock, and removes the server's placeholder", async ({ page }) => {
  const problems = collectProblems(page);
  const device = await addDevice(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Set up" }).click();
  await expect(page.getByText("Balance: 1234")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Balance: 1234")).toBeVisible();
  await expect(page.locator("[aria-busy]")).toHaveCount(0);

  await page.getByRole("button", { name: "Lock now" }).click();
  await page.reload();
  await expect(page.getByText("Note is locked")).toBeVisible();
  await expect(page.locator("[aria-busy]")).toHaveCount(0);
  await device.recognise(false);
  await page.getByRole("button", { name: "Unlock" }).click();
  await expect(page.getByText(/try again/i)).toBeVisible();
  await expect(page.getByText("Balance")).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("shares one lock with the React adapter from the other package", async ({ page }) => {
  const problems = collectProblems(page);
  await addDevice(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Set up" }).click();
  await page.getByRole("button", { name: "Show React" }).click();
  const angular = page.getByText("Balance: 1234");
  const react = page.getByText("React secret");
  await expect(react).toBeVisible();

  // Tabs learn of a lock through storage, but one page is told only by its own runtime.
  await page.getByRole("button", { name: "Lock from React" }).click();
  await expect(angular).toHaveCount(0);
  await expect(react).toHaveCount(0);
  await page.getByRole("button", { name: "Unlock" }).first().click();
  await expect(angular).toBeVisible();
  await expect(react).toBeVisible();
  expect(problems).toEqual([]);
});
