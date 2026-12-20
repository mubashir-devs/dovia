import { expect, test, type Page } from "@playwright/test";
import path from "node:path";

const unique = () => Math.random().toString(36).slice(2, 8);

async function signInAs(page: Page, name: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByRole("button", { name: `Continue as ${name}` }).click();
  await expect(page).toHaveURL(/\/$/);
}

async function waitForSaved(page: Page) {
  await expect(page.locator('[data-save-status="saved"]:visible').first()).toBeVisible({ timeout: 15_000 });
}

test("redirects signed-out visitors to the demo login", async ({ page }) => {
  await page.context().clearCookies();
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText("not production-grade authentication", { exact: false })).toBeVisible();
});

test("create, format, rename, autosave and persist across reload", async ({ page }) => {
  await signInAs(page, "Alex Morgan");
  await page.getByRole("button", { name: "New document" }).first().click();
  await expect(page).toHaveURL(/\/documents\/[0-9a-f-]+$/);

  const title = `E2E plan ${unique()}`;
  const titleInput = page.getByRole("textbox", { name: "Document title" });
  await titleInput.fill(title);

  const editor = page.locator(".dovia-prose");
  await editor.click();
  await page.getByRole("button", { name: "Text style: Normal text" }).click();
  await page.getByRole("menuitem", { name: "Heading 1" }).click();
  await page.keyboard.type("Launch checklist");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Bold", exact: true }).click();
  await page.keyboard.type("Bold words");
  await page.getByRole("button", { name: "Bold", exact: true }).click();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Underline" }).click();
  await page.keyboard.type("Underlined");
  await page.getByRole("button", { name: "Underline" }).click();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Bulleted list" }).click();
  await page.keyboard.type("First bullet");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Second bullet");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Numbered list" }).click();
  await page.keyboard.type("Step one");

  await waitForSaved(page);
  await page.reload();

  await expect(page.getByRole("textbox", { name: "Document title" })).toHaveValue(title);
  await expect(editor.locator("h1")).toHaveText("Launch checklist");
  await expect(editor.locator("strong")).toHaveText("Bold words");
  await expect(editor.locator("u")).toHaveText("Underlined");
  await expect(editor.locator("ul > li")).toHaveCount(2);
  await expect(editor.locator("ol > li")).toHaveText(["Step one"]);

  // Shows up on the dashboard and is searchable by content.
  await page.goto(`/mine?q=${encodeURIComponent("Launch checklist")}`);
  await expect(page.getByRole("link", { name: title, exact: true })).toBeVisible();
});

test("owner shares; recipient sees it in Shared with me and edits; others are blocked", async ({ page }) => {
  await signInAs(page, "Alex Morgan");
  await page.getByRole("button", { name: "New document" }).first().click();
  const title = `Shared spec ${unique()}`;
  await page.getByRole("textbox", { name: "Document title" }).fill(title);
  await page.locator(".dovia-prose").click();
  await page.keyboard.type("Owner wrote this.");
  await waitForSaved(page);
  const docUrl = page.url();

  await page.getByRole("button", { name: /Share/ }).first().click();
  await page.getByRole("button", { name: "Share with Sarah Chen" }).click();
  await expect(page.getByText("Shared with Sarah Chen")).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Permission for Sarah Chen" })).toHaveValue("edit");
  await page.keyboard.press("Escape");

  // Recipient
  await signInAs(page, "Sarah Chen");
  await page.getByRole("link", { name: /Shared with me/ }).first().click();
  await expect(page).toHaveURL(/\/shared$/);
  await expect(page.getByRole("heading", { name: "Shared with me" })).toBeVisible();
  await page.getByRole("link", { name: title, exact: true }).click();
  await expect(page.getByText("Owned by Alex Morgan")).toBeVisible();
  await page.locator(".dovia-prose").click();
  await page.keyboard.press("End");
  await page.keyboard.type(" Sarah added this.");
  await waitForSaved(page);
  await page.reload();
  await expect(page.locator(".dovia-prose")).toContainText("Owner wrote this. Sarah added this.");
  // Non-owners cannot change sharing.
  await page.getByRole("button", { name: /Share/ }).first().click();
  await expect(page.getByText("Only the owner, Alex Morgan, can change who has access.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Share with/ })).toHaveCount(0);
  await page.keyboard.press("Escape");

  // Unrelated user is blocked server-side, even with the direct URL.
  await signInAs(page, "Jordan Lee");
  await page.goto(docUrl);
  await expect(page.getByRole("heading", { name: "You don’t have access to this document" })).toBeVisible();
  await expect(page.locator(".dovia-prose")).toHaveCount(0);
  await expect(page.getByText("Owner wrote this.")).toHaveCount(0);
});

test("imports a Markdown file into an editable document", async ({ page }) => {
  await signInAs(page, "Alex Morgan");
  await page.getByRole("button", { name: "Import file" }).first().click();
  await expect(page.getByText("Supported: .txt, .md · Max 1 MB")).toBeVisible();
  await page.getByTestId("import-input").setInputFiles(path.join(__dirname, "fixtures", "roadmap.md"));
  await expect(page).toHaveURL(/\/documents\/[0-9a-f-]+$/);
  await expect(page.getByRole("textbox", { name: "Document title" })).toHaveValue("roadmap");
  const editor = page.locator(".dovia-prose");
  await expect(editor.locator("h1")).toHaveText("Imported roadmap");
  await expect(editor.locator("strong")).toHaveText("Markdown");
  await expect(editor.locator("ul > li")).toHaveCount(2);
  await expect(editor.locator("ol > li")).toHaveCount(2);

  await editor.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type(" edited");
  await waitForSaved(page);
  await page.reload();
  await expect(editor).toContainText("Build edited");
});

test("imports a plain-text file into an editable document", async ({ page }) => {
  await signInAs(page, "Alex Morgan");
  await page.getByRole("button", { name: "Import file" }).first().click();
  await page.getByTestId("import-input").setInputFiles(path.join(__dirname, "fixtures", "meeting-notes.txt"));
  await expect(page).toHaveURL(/\/documents\/[0-9a-f-]+$/);
  await expect(page.getByRole("textbox", { name: "Document title" })).toHaveValue("meeting notes");
  const editor = page.locator(".dovia-prose");
  // Blank lines become paragraphs; single newlines become line breaks.
  await expect(editor.locator("p")).toHaveCount(3);
  await expect(editor.locator("p").first()).toContainText("Weekly sync notes");
  await expect(editor.locator("p br")).toHaveCount(3);

  await editor.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type(" Done.");
  await waitForSaved(page);
  await page.reload();
  await expect(editor).toContainText("Sarah drafts the announcement. Done.");
});

test("rejects unsupported file types with a clear message", async ({ page }) => {
  await signInAs(page, "Alex Morgan");
  await page.getByRole("button", { name: "Import file" }).first().click();
  await page.getByTestId("import-input").setInputFiles({
    name: "report.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4"),
  });
  await expect(page.getByRole("alert")).toHaveText(/Unsupported file type/);
});

test("view-only collaborators get a read-only editor", async ({ page }) => {
  await signInAs(page, "Alex Morgan");
  await page.getByRole("button", { name: "New document" }).first().click();
  const title = `Read only ${unique()}`;
  await page.getByRole("textbox", { name: "Document title" }).fill(title);
  await waitForSaved(page);
  await page.getByRole("button", { name: /Share/ }).first().click();
  await page.getByRole("combobox", { name: "Permission to give Jordan Lee" }).selectOption("view");
  await page.getByRole("button", { name: "Share with Jordan Lee" }).click();
  await expect(page.getByRole("combobox", { name: "Permission for Jordan Lee" })).toHaveValue("view");
  const docUrl = page.url();

  await signInAs(page, "Jordan Lee");
  await page.goto(docUrl);
  await expect(page.getByText("You have view-only access.", { exact: false })).toBeVisible();
  await expect(page.locator(".dovia-prose")).toHaveAttribute("contenteditable", "false");
  await expect(page.getByRole("textbox", { name: "Document title" })).toHaveAttribute("readonly", "");
});
