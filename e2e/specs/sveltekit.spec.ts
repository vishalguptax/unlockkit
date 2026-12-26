import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { addDevice, collectProblems } from "./device.ts";

const balance = (page: Page) => page.getByText("Balance: 1234");
const button = (page: Page, name: string) => page.getByRole("button", { name }).first();

test("the packed files hold one runtime", async ({ page }) => {
  const dist = join(import.meta.dirname, "../fixtures/sveltekit/node_modules/unlockkit/dist");
  const copies = readdirSync(dist, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.(js|svelte)$/.test(file))
    .filter((file) => readFileSync(join(dist, file), "utf8").includes("function getRuntime("));
  expect(copies).toHaveLength(1);

  // `UnlockError` comes from the same file as the runtime, so two copies would differ here.
  await page.goto("/");
  await expect(page.getByLabel("Same package")).toHaveText("true");
});

test("the server sends no locked content", async ({ request }) => {
  const html = await (await request.get("/")).text();

  expect(html).toContain("Accounts");
  expect(html).toContain('aria-busy="true"');
  expect(html).not.toContain("Balance");
  expect(html).not.toContain("Note");
});

test("hydrates without warnings, then sets up, locks and unlocks", async ({ page }) => {
  const problems = collectProblems(page);
  await addDevice(page);
  await page.goto("/");
  await expect(button(page, "Set up")).toBeVisible();
  await expect(balance(page)).toHaveCount(0);

  await button(page, "Set up").click();
  await expect(balance(page)).toBeVisible();
  await page.getByLabel("Note").fill("draft");

  await button(page, "Lock now").click();
  await expect(balance(page)).toHaveCount(0);
  await expect(page.getByLabel("Note")).toBeHidden();
  await button(page, "Unlock").click();
  await expect(balance(page)).toBeVisible();
  await expect(page.getByLabel("Note")).toHaveValue("draft");
  expect(problems).toEqual([]);
});

test("a custom confirm dialog verifies the user", async ({ page }) => {
  const problems = collectProblems(page);
  await addDevice(page);
  await page.goto("/");
  await button(page, "Set up").click();
  await expect(balance(page)).toBeVisible();

  await button(page, "Pay").click();
  await expect(page.getByRole("dialog")).toContainText("Send 50 euros?");
  await button(page, "Not now").click();
  await expect(page.getByLabel("Answer")).toHaveText("false");
  await button(page, "Pay").click();
  await button(page, "Send it").click();
  await expect(page.getByLabel("Answer")).toHaveText("true");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(problems).toEqual([]);
});
