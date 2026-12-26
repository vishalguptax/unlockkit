import { expect, test } from "@playwright/test";
import { addDevice, collectProblems } from "./device.ts";

test("the server sends no locked content", async ({ request }) => {
  const html = await (await request.get("/")).text();

  expect(html).toContain("Accounts");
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
  await page.reload();
  await expect(page.getByText("Note is locked")).toBeVisible();
  await expect(balance).toHaveCount(0);

  await page.getByRole("button", { name: "Unlock" }).click();
  await expect(balance).toBeVisible();
  await expect(page.getByLabel("Status")).toHaveText("unlocked");
  await page.getByRole("button", { name: "Pay" }).click();
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByLabel("Answer")).toHaveText("true");
  expect(problems).toEqual([]);
});

test("an unrecognised user stays out and recovery reaches the listener", async ({ page }) => {
  const problems = collectProblems(page);
  const device = await addDevice(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Set up" }).click();
  await expect(page.getByLabel("Status")).toHaveText("unlocked");
  await page.getByRole("button", { name: "Lock now" }).click();
  await device.recognise(false);
  const recover = page.getByRole("button", { name: "Can't unlock? Sign in again" });
  for (let attempt = 0; attempt < 2; attempt += 1) {
    await expect(recover).toBeHidden();
    await page.getByRole("button", { name: "Unlock", exact: true }).click();
    await expect(page.getByLabel("Status")).toHaveText("locked");
    await expect(page.getByText(/try again/i)).toBeVisible();
  }

  await recover.click();
  await expect(page.getByText("Log in again")).toBeVisible();
  await expect(page.getByText("Balance")).toHaveCount(0);
  expect(problems).toEqual([]);
});
