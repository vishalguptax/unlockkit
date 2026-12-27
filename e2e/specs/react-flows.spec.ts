import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { addDevice, collectProblems, type Device } from "./device.ts";

let device: Device;
let problems: string[];

const balance = (page: Page) => page.getByText("Balance: 1234");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function setUp(page: Page) {
  await button(page, "Set up").first().click();
  await expect(balance(page)).toBeVisible();
}

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html)])).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  problems = collectProblems(page);
  await page.clock.install();
  device = await addDevice(page);
  await page.goto("/");
});

test.afterEach(() => expect(problems).toEqual([]));

test("setup, lock, reload and unlock", async ({ page }) => {
  await setUp(page);
  await page.reload();
  await expect(balance(page)).toBeVisible();

  await button(page, "Lock now").click();
  await expect(balance(page)).toHaveCount(0);
  await page.reload();
  await expect(button(page, "Unlock").first()).toBeVisible();
  await expect(balance(page)).toHaveCount(0);

  await button(page, "Unlock").first().click();
  await expect(balance(page)).toBeVisible();
});

test("an unrecognised user stays out and is offered recovery", async ({ page }) => {
  await setUp(page);
  await button(page, "Lock now").click();
  await device.recognise(false);
  const recover = button(page, "Can't unlock? Sign in again").first();
  for (let attempt = 0; attempt < 2; attempt += 1) {
    await expect(recover).toBeHidden();
    await button(page, "Unlock").first().click();
    await expect(page.getByLabel("Status")).toHaveText("locked");
    await expect(page.getByText(/try again/i).first()).toBeVisible();
  }
  await expectAccessible(page);

  await recover.click();
  await expect(page.getByText("Log in again")).toBeVisible();
  await expect(balance(page)).toHaveCount(0);
});

test("a passkey deleted from the device does not open content", async ({ page }) => {
  await setUp(page);
  await button(page, "Lock now").click();
  await device.forgetPasskeys();
  await button(page, "Unlock").first().click();

  await expect(page.getByLabel("Status")).toHaveText("locked");
  await expect(balance(page)).toHaveCount(0);
});

test("content locks after the idle time and keeps a draft", async ({ page }) => {
  await setUp(page);
  await page.getByLabel("Note").fill("draft");
  await page.clock.runFor(61_000);

  await expect(balance(page)).toHaveCount(0);
  await expect(page.getByLabel("Note")).toBeHidden();
  await button(page, "Unlock").first().click();
  await expect(page.getByLabel("Note")).toHaveValue("draft");
});

test("locking one tab locks the other", async ({ page, context }) => {
  await setUp(page);
  const other = await context.newPage();
  await other.goto("/");
  await expect(balance(other)).toBeVisible();

  await button(other, "Lock now").click();
  await expect(balance(page)).toHaveCount(0);
});

test("confirm asks in a dialog", async ({ page }) => {
  await setUp(page);
  await button(page, "Pay").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Send 50 euros?");
  await expectAccessible(page);

  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Answer")).toHaveText("false");
  await button(page, "Pay").click();
  await button(page, "Confirm").click();
  await expect(page.getByLabel("Answer")).toHaveText("true");
  await expect(dialog).toHaveCount(0);
});

test("verify asks the device without a dialog and opens nothing", async ({ page }) => {
  await setUp(page);
  await button(page, "Lock now").click();
  await button(page, "Send at once").click();

  await expect(page.getByLabel("Answer")).toHaveText("true");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(balance(page)).toHaveCount(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`the lock screens are accessible in ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await expect(button(page, "Set up").first()).toBeVisible();
    await expectAccessible(page);

    await setUp(page);
    await button(page, "Lock now").click();
    await expectAccessible(page);
  });
}
