import { expect, test } from "@playwright/test";

test("the packed package runs in a bundled app", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("status")).toHaveText("unsupported");
});
