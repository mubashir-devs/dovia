import { expect, test } from "@playwright/test";

// Runs only in the "mobile" Playwright project (Pixel 7 emulation).
test("mobile: dashboard, create, edit, autosave and share are usable on a phone", async ({ page }) => {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByRole("button", { name: "Continue as Alex Morgan" }).click();
  await expect(page).toHaveURL(/\/$/);

  // Mobile navigation replaces the sidebar.
  await expect(page.getByRole("navigation", { name: "Documents" }).getByRole("link", { name: "Shared with me" })).toBeVisible();
  await expect(page.getByRole("searchbox", { name: /Search documents/ })).toBeVisible();
  // Nothing overflows the viewport horizontally.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  await page.getByRole("button", { name: "New document" }).first().click();
  await expect(page).toHaveURL(/\/documents\/[0-9a-f-]+$/);
  const title = `Mobile note ${Math.random().toString(36).slice(2, 8)}`;
  await page.getByRole("textbox", { name: "Document title" }).fill(title);
  await page.locator(".dovia-prose").click();
  await page.keyboard.type("Typed on a phone.");
  await expect(page.locator('[data-save-status="saved"]:visible').first()).toBeVisible({ timeout: 15_000 });
  await page.reload();
  await expect(page.locator(".dovia-prose")).toContainText("Typed on a phone.");

  // Icon-only Share button keeps an accessible name and opens the dialog.
  await page.getByRole("button", { name: /^Share/ }).first().click();
  await expect(page.getByRole("dialog")).toContainText(`Share “${title}”`);
  await expect(page.getByRole("button", { name: "Share with Sarah Chen" })).toBeVisible();
});
