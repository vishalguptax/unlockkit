import { expect, test } from "@playwright/test";
import { collectProblems } from "./device.ts";

test("content stays hidden and recovery works without a usable device", async ({ page }) => {
  const problems = collectProblems(page);
  await page.addInitScript(() => Reflect.deleteProperty(window, "PublicKeyCredential"));
  await page.goto("/");

  await expect(page.getByLabel("Status")).toHaveText("unsupported");
  await expect(page.getByText("Balance: 1234")).toHaveCount(0);
  await page.getByRole("button", { name: "Pay" }).click();
  await expect(page.getByLabel("Answer")).toHaveText("false");
  await page.getByRole("button", { name: "Can't unlock? Sign in again" }).first().click();
  await expect(page.getByText("Log in again")).toBeVisible();
  expect(problems).toEqual([]);
});

test("the built-in screen is styled under a strict style policy", async ({ page }) => {
  await page.goto("/");
  const screen = page.locator(".uk-screen").first();

  await expect(screen).toBeVisible();
  await expect(screen).toHaveCSS("text-align", "center");
});
