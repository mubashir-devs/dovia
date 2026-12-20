// Captures real screenshots of a running Dovia instance into ./screenshots.
// Usage: node scripts/capture-screenshots.mjs [baseUrl]   (default http://localhost:3000)
// Creates a "Product launch plan" document as Alex and shares it with Sarah.
import { chromium } from "@playwright/test";
import path from "node:path";

const BASE = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const OUT = path.resolve("screenshots");
const shot = (page, name, opts = {}) => page.screenshot({ path: path.join(OUT, name), ...opts });

async function signIn(page, name) {
  await page.context().clearCookies();
  await page.goto(`${BASE}/login`);
  await page.getByRole("button", { name: `Continue as ${name}` }).click();
  await page.waitForURL(`${BASE}/`);
  await page.waitForLoadState("networkidle");
}
async function saved(page) {
  await page.locator('[data-save-status="saved"]').first().waitFor({ timeout: 20_000 });
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

await page.goto(`${BASE}/login`);
await shot(page, "01-login.png");

await signIn(page, "Alex Morgan");

// Rich-text document
await page.getByRole("button", { name: "New document" }).first().click();
await page.waitForURL(/\/documents\//);
await page.getByRole("textbox", { name: "Document title" }).fill("Product launch plan");
const ed = page.locator(".dovia-prose");
await ed.click();
const btn = (n) => page.getByRole("button", { name: n, exact: true });
await page.getByRole("button", { name: /^Text style/ }).click();
await page.getByRole("menuitem", { name: "Heading 1" }).click();
await page.keyboard.type("Product launch plan");
await page.keyboard.press("Enter");
await page.keyboard.type("This plan covers the ");
await btn("Bold").click(); await page.keyboard.type("public beta"); await btn("Bold").click();
await page.keyboard.type(", the ");
await btn("Italic").click(); await page.keyboard.type("marketing site"); await btn("Italic").click();
await page.keyboard.type(" and ");
await btn("Underline").click(); await page.keyboard.type("support readiness"); await btn("Underline").click();
await page.keyboard.type(".");
await page.keyboard.press("Enter");
await page.getByRole("button", { name: /^Text style/ }).click();
await page.getByRole("menuitem", { name: "Heading 2" }).click();
await page.keyboard.type("Goals");
await page.keyboard.press("Enter");
await btn("Bulleted list").click();
await page.keyboard.type("Onboard 500 beta teams");
await page.keyboard.press("Enter");
await page.keyboard.type("Time to first document under two minutes");
await page.keyboard.press("Enter");
await page.keyboard.press("Enter");
await page.getByRole("button", { name: /^Text style/ }).click();
await page.getByRole("menuitem", { name: "Heading 2" }).click();
await page.keyboard.type("Timeline");
await page.keyboard.press("Enter");
await btn("Numbered list").click();
await page.keyboard.type("Private preview: March");
await page.keyboard.press("Enter");
await page.keyboard.type("Public beta: April");
await page.keyboard.press("Enter");
await page.keyboard.type("General availability: June");
await saved(page);
await page.keyboard.press("ArrowUp");
await page.mouse.move(0, 0);
await shot(page, "03-rich-text-editor.png");
const docUrl = page.url();

// Share with Sarah
await page.getByRole("button", { name: /^Share/ }).first().click();
await page.getByRole("button", { name: "Share with Sarah Chen" }).click();
await page.getByText("Shared with Sarah Chen").first().waitFor();
await page.waitForTimeout(400);
await shot(page, "05-share-dialog.png");
await page.keyboard.press("Escape");

// Import
await page.goto(`${BASE}/`);
await page.getByRole("button", { name: "Import file" }).first().click();
await page.getByText("Supported: .txt, .md").waitFor();
await page.waitForTimeout(300);
await shot(page, "04a-import-dialog.png");
await page.getByTestId("import-input").setInputFiles(path.resolve("e2e/fixtures/roadmap.md"));
await page.waitForURL(/\/documents\//);
await page.locator(".dovia-prose h1").waitFor();
await page.waitForTimeout(500);
await shot(page, "04b-imported-markdown.png");

// Dashboard
await page.goto(`${BASE}/`);
await page.waitForLoadState("networkidle");
await shot(page, "02-dashboard.png");

// Recipient view
await signIn(page, "Sarah Chen");
await page.goto(`${BASE}/shared`);
await page.waitForLoadState("networkidle");
await shot(page, "06-shared-with-me.png");

// Unauthorized user
await signIn(page, "Jordan Lee");
await page.goto(docUrl);
await page.getByText("You don’t have access").waitFor();
await shot(page, "07-access-denied.png");

// Mobile
const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await signIn(mobile, "Alex Morgan");
await shot(mobile, "08-mobile-dashboard.png");
await mobile.goto(docUrl);
await mobile.locator(".dovia-prose h1").waitFor();
await mobile.waitForTimeout(400);
await shot(mobile, "09-mobile-editor.png");

await browser.close();
console.log(`Screenshots written to ${OUT}`);
