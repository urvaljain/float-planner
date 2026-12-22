import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("updates the verdict from the sentence and applies and undoes a lever", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Know your lowest point before you move.");
  await expect(page.getByTestId("buffer")).toHaveText("₹16,000");
  await page.getByRole("button", { name: "Edit savings, ₹60,000" }).click();
  const savings = page.getByRole("spinbutton", { name: "savings" });
  await savings.fill("70000");
  await savings.press("Enter");
  await expect(page.getByTestId("buffer")).toHaveText("₹6,000");
  await page.getByRole("button", { name: "Apply find a lower rent" }).click();
  await expect(page.getByTestId("buffer")).toHaveText("₹2,000");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.getByTestId("buffer")).toHaveText("₹6,000");
});

test("shows real dates and recalculates salary slip and a dated custom cost", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Edit move date, 1 Jan 2027" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit first salary date, 29 Jan 2027" })).toBeVisible();
  await page.getByRole("checkbox", { name: "What if salary slips one week?" }).check();
  await expect(page.getByTestId("buffer")).toHaveText("₹29,900");
  await page.getByRole("button", { name: "Add a cost" }).click();
  await page.getByLabel("Cost name").fill("Extra baggage");
  await page.getByLabel("Amount (₹)").fill("500");
  await page.getByRole("button", { name: "Add cost", exact: true }).click();
  await expect(page.getByTestId("buffer")).toHaveText("₹30,400");
  await page.locator(".week-row summary").first().click();
  await expect(page.getByRole("heading", { name: "Extra baggage" })).toBeVisible();
  await expect(page.locator(".week-detail").getByText("Extra baggage", { exact: true })).toBeVisible();
});

test("fits mobile and passes the automated WCAG AA scan", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("img", { name: /Balance over twelve weeks/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations).toEqual([]);
});
