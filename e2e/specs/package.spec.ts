import { expect, test } from "@playwright/test";

test("the packed package runs in a bundled app", async ({ page }) => {
  await page.goto("/core.html");

  await expect(page.getByRole("status")).toHaveText("unsupported");
});

test("the stylesheet can be imported as a file", async ({ page }) => {
  await page.goto("/core.html");
  const rules = await page.evaluate(() =>
    [...document.styleSheets].flatMap(({ cssRules }) => [...cssRules].map((rule) => rule.cssText)),
  );

  expect(rules.join()).toContain(".uk-button");
});
