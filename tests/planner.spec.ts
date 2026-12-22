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
  await expect(page.getByText(/With your first salary delayed one week/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit scheduled first salary date, 5 Feb 2027" })).toBeVisible();
  await expect(page.getByText("Scheduled 29 Jan 2027")).toBeVisible();
  await page.getByRole("button", { name: "Add a cost" }).click();
  await page.getByLabel("Cost name").fill("Extra baggage");
  await page.getByLabel("Amount (₹)").fill("500");
  await page.getByRole("button", { name: "Add cost", exact: true }).click();
  await expect(page.getByTestId("buffer")).toHaveText("₹30,400");
  await page.locator(".week-row summary").first().click();
  await expect(page.getByRole("heading", { name: "Extra baggage" })).toBeVisible();
  await expect(page.locator(".week-detail").getByText("Extra baggage", { exact: true })).toBeVisible();
});

test("matches the chart and split-deposit preview to the applied plan", async ({ page }) => {
  await page.goto("/");
  const chart = page.locator(".chart-figure");
  await expect(chart.getByText("₹60,000", { exact: true })).toBeVisible();
  await expect(chart.getByText("-₹58,400", { exact: true })).toBeVisible();
  await expect(chart.getByText("Low + salary", { exact: true })).toBeVisible();
  await expect(chart.getByText("29 Jan", { exact: true })).toBeVisible();
  await expect(chart.getByText("28 Feb", { exact: true })).toBeVisible();
  await expect(chart.locator(".chart-tick").getByText("₹60k", { exact: true })).toHaveCount(0);

  await expect(page.getByText("₹5,600 buffer after change", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Apply split the deposit" }).click();
  await expect(page.getByTestId("buffer")).toHaveText("₹5,600");
  await expect(page.getByText(/lowest balance is ₹4,400 on 26 Feb/)).toBeVisible();
});

test("saves the plan, shares a snapshot, and warns before replacing estimates", async ({ page, context, browser }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.getByRole("button", { name: "Edit savings, ₹60,000" }).click();
  const savings = page.getByRole("spinbutton", { name: "savings" });
  await savings.fill("90000");
  await savings.press("Enter");
  await expect(page.getByText("Buffer covered")).toBeVisible();
  await page.getByRole("button", { name: "Edit Rent, ₹12,000", exact: true }).click();
  const rent = page.getByRole("spinbutton", { name: "Rent" });
  await rent.fill("11000");
  await rent.press("Enter");
  await page.reload();
  await expect(page.getByRole("button", { name: "Edit Rent, ₹11,000", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit savings, ₹90,000" })).toBeVisible();

  await page.getByRole("button", { name: "Copy plan link" }).click();
  await expect(page.getByText("Plan link copied.")).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(new URL(link).hash).toMatch(/^#plan=/);
  const clean = await browser.newContext();
  try {
    const shared = await clean.newPage();
    await shared.goto(link);
    await expect(shared.getByRole("button", { name: "Edit Rent, ₹11,000", exact: true })).toBeVisible();
    await expect(shared.getByRole("button", { name: "Edit savings, ₹90,000" })).toBeVisible();
    await shared.reload();
    await expect(shared.getByRole("button", { name: "Edit Rent, ₹11,000", exact: true })).toBeVisible();
  } finally {
    await clean.close();
  }

  await page.getByRole("button", { name: "Edit city, Bengaluru" }).click();
  await page.getByRole("button", { name: "Hyderabad", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("replaces your edited estimates");
  await page.getByRole("button", { name: "Keep Bengaluru" }).click();
  await page.getByRole("button", { name: "Hyderabad", exact: true }).click();
  await page.getByRole("button", { name: "Switch to Hyderabad" }).click();
  await expect(page.getByRole("button", { name: "Edit Rent, ₹9,500", exact: true })).toBeVisible();
});

test("fits mobile and passes the automated WCAG AA scan", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("img", { name: /Balance over twelve weeks/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  for (const name of ["Edit city, Bengaluru", "Edit savings, ₹60,000", "Edit first salary week, week five", "Edit move date, 1 Jan 2027"]) {
    await page.getByRole("button", { name, exact: true }).click();
    const bounds = await page.getByRole("dialog").boundingBox();
    expect(bounds?.x).toBeGreaterThanOrEqual(0);
    expect((bounds?.x ?? 0) + (bounds?.width ?? 0)).toBeLessThanOrEqual(390);
    await page.keyboard.press("Escape");
  }
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations).toEqual([]);
});
