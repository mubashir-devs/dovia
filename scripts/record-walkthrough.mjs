// Records a captioned walkthrough video of a running Dovia instance with Playwright.
// Usage: node scripts/record-walkthrough.mjs [baseUrl] [outDir]
//   baseUrl defaults to http://localhost:3000; outDir defaults to ./walkthrough-video
// It drives the real app (no mocks): as Sarah it creates "Product launch plan", imports
// e2e/fixtures/roadmap.md, shares with Jordan, then switches users to show shared access,
// a server-side access denial and view-only mode. Title cards summarise the architecture,
// scope cuts and AI workflow. Output: a single .webm file in outDir.
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const BASE = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const OUT = path.resolve(process.argv[3] ?? "walkthrough-video");
const SHOTS = process.env.WALKTHROUGH_SHOTS; // optional dir for checkpoint screenshots
const SIZE = { width: 1280, height: 800 };
const FIXTURES = path.resolve("e2e/fixtures");

fs.mkdirSync(OUT, { recursive: true });
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

// Overlay: a visible cursor and a caption bar. Re-created on every navigation;
// the current caption survives navigations through sessionStorage.
const overlay = () => {
  const install = () => {
    if (document.getElementById("__wt_cursor")) return;
    const style = document.createElement("style");
    style.textContent = `
      #__wt_cursor{position:fixed;z-index:2147483647;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;
        background:rgba(17,24,39,.85);border:2px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.35);pointer-events:none;
        transition:transform .12s;left:-50px;top:-50px}
      #__wt_cursor.down{transform:scale(.7);background:rgba(37,99,235,.95)}
      #__wt_cap{position:fixed;z-index:2147483646;left:280px;bottom:20px;max-width:580px;pointer-events:none;
        background:rgba(17,24,39,.92);color:#fff;border-radius:12px;padding:12px 16px;font:15px/1.45 Inter,system-ui,sans-serif;
        box-shadow:0 8px 24px rgba(0,0,0,.25)}
      #__wt_cap b{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#93c5fd;margin-bottom:2px}
      #__wt_cap:empty{display:none}`;
    document.head.appendChild(style);
    const c = document.createElement("div");
    c.id = "__wt_cursor";
    const cap = document.createElement("div");
    cap.id = "__wt_cap";
    document.body.append(c, cap);
    const saved = sessionStorage.getItem("__wt_cursor");
    if (saved) { const [x, y] = JSON.parse(saved); c.style.left = x + "px"; c.style.top = y + "px"; }
    window.__wtCaption = (html) => { cap.innerHTML = html ?? ""; };
    window.__wtCaption(sessionStorage.getItem("__wt_cap"));
    addEventListener("mousemove", (e) => {
      c.style.left = e.clientX + "px"; c.style.top = e.clientY + "px";
      sessionStorage.setItem("__wt_cursor", JSON.stringify([e.clientX, e.clientY]));
    }, true);
    addEventListener("mousedown", () => c.classList.add("down"), true);
    addEventListener("mouseup", () => c.classList.remove("down"), true);
  };
  if (document.body) install(); else addEventListener("DOMContentLoaded", install);
};

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: SIZE, recordVideo: { dir: OUT, size: SIZE } });
await context.addInitScript(overlay);
const page = await context.newPage();
page.setDefaultTimeout(30_000);

const wait = (ms) => page.waitForTimeout(ms);
let shotN = 0;
const shot = async (name) => {
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${String(++shotN).padStart(2, "0")}-${name}.png`) });
};
// Hold time scales with caption length so it can be read comfortably.
async function caption(chapter, text, minMs = 0) {
  const html = text ? `<b>${chapter}</b>${text}` : "";
  await page.evaluate((h) => {
    sessionStorage.setItem("__wt_cap", h);
    window.__wtCaption?.(h);
  }, html).catch(() => {});
  if (text) await wait(Math.max(minMs, 1200 + text.split(/\s+/).length * 205));
}
async function moveTo(locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box) throw new Error("Element has no bounding box");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 25 });
  await wait(250);
}
async function click(locator) {
  await moveTo(locator);
  await locator.click();
  await wait(400);
}
const visible = (locator) => locator.filter({ visible: true }).first();
const type = (text) => page.keyboard.type(text, { delay: 45 });
const saved = () => page.locator('[data-save-status="saved"]:visible').first().waitFor({ timeout: 20_000 });
const btn = (name) => page.getByRole("button", { name, exact: true });

async function switchUser(name) {
  await caption("", "");
  await click(visible(page.locator('[aria-label^="Account: "]')));
  await wait(600);
  await click(page.getByRole("menuitem", { name: new RegExp(name) }));
  await page.waitForURL(`${BASE}/`);
  await page.waitForLoadState("networkidle");
  await wait(600);
}

// Full-screen title card rendered in the same page (so the video is one continuous file).
async function card({ kicker, title, body, ms }) {
  await page.setContent(`<!doctype html><html><head><style>
    body{margin:0;height:100vh;display:flex;align-items:center;justify-content:center;
      background:linear-gradient(135deg,#0f172a,#1e3a8a);font-family:Inter,system-ui,sans-serif;color:#e2e8f0}
    .c{width:1040px}
    .k{font-size:15px;letter-spacing:.14em;text-transform:uppercase;color:#93c5fd;margin-bottom:10px}
    h1{font-size:44px;line-height:1.15;margin:0 0 26px;color:#fff;font-weight:700}
    ul{margin:0;padding-left:24px;font-size:22px;line-height:1.55}
    li{margin:0 0 8px} li b{color:#fff}
    code,pre{font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
    code{background:rgba(255,255,255,.1);padding:1px 6px;border-radius:5px;font-size:.9em}
    pre{background:rgba(2,6,23,.6);border:1px solid rgba(148,163,184,.25);border-radius:12px;padding:16px 20px;
      font-size:15px;line-height:1.5;color:#cbd5e1;margin:18px 0 0;white-space:pre}
    .s{color:#94a3b8;font-size:18px;margin-top:22px}
  </style></head><body><div class="c"><div class="k">${kicker}</div><h1>${title}</h1>${body}</div></body></html>`);
  await shot(`card-${kicker.toLowerCase().replace(/\W+/g, "-")}`);
  await wait(ms);
}

// ───────────────────────── 1. Intro ─────────────────────────
await card({
  kicker: "Walkthrough",
  title: "Dovia — a lightweight collaborative document editor",
  body: `<ul>
    <li><b>Rich-text documents</b> with autosave</li>
    <li><b>File import</b>: <code>.txt</code> and <code>.md</code> become editable documents</li>
    <li><b>Sharing</b>: owners grant <i>Can edit</i> or <i>Can view</i>, enforced on the server</li>
    <li><b>Persistence</b> in PostgreSQL (Neon), deployed on Vercel</li>
  </ul>
  <div class="s">Next.js 16 · React 19 · Tiptap 3 · Drizzle ORM · PostgreSQL &nbsp;·&nbsp; ${BASE.replace(/^https?:\/\//, "")}</div>`,
  ms: 10_000,
});

// ───────────────────────── 2. Sign in ─────────────────────────
await page.goto(`${BASE}/login`);
await page.waitForLoadState("networkidle");
await caption("Sign in", "Sign-in is a demo account picker with three seeded users. It is deliberately labelled as demo-only, not real authentication.");
await shot("login");
await click(page.getByRole("button", { name: "Continue as Sarah Chen" }));
await page.waitForURL(`${BASE}/`);
await page.waitForLoadState("networkidle");

// ───────────────────────── 3. Dashboard ─────────────────────────
await caption("Dashboard", "Sarah's dashboard: recent documents, plus <i>My documents</i> and <i>Shared with me</i> in the sidebar. Every row shows the owner, last edit and an access badge.");
await shot("dashboard");
await click(visible(page.getByRole("link", { name: /Shared with me/ })));
await page.waitForURL(/\/shared$/);
await caption("Dashboard", "<i>Shared with me</i> lists documents other people shared with Sarah, such as Alex's <i>Welcome to Dovia</i>.");
await click(visible(page.getByRole("link", { name: /My documents/ })));
await page.waitForURL(/\/mine$/);
await click(page.getByRole("searchbox", { name: "Search documents by title or content" }).or(page.getByLabel("Search documents by title or content")).first());
await type("roadmap");
await caption("Search", "Search matches words inside documents, not only titles.", 2500);
const clear = page.getByRole("button", { name: "Clear search" });
if (await clear.isVisible()) await click(clear);
const q3Href = await page.getByRole("link", { name: "Q3 planning notes", exact: true }).first().getAttribute("href");

// ───────────────────────── 4. Create + format ─────────────────────────
await caption("Create", "Creating a document opens it straight in the editor. The title can be renamed inline.");
await click(visible(page.getByRole("button", { name: "New document" })));
await page.waitForURL(/\/documents\/[0-9a-f-]+$/);
await page.waitForLoadState("networkidle");
const title = page.getByRole("textbox", { name: "Document title" });
await click(title);
await page.keyboard.press("Control+A");
await type("Product launch plan");
await page.keyboard.press("Enter");

const ed = page.locator(".dovia-prose");
await caption("Rich text", "The toolbar covers headings, bold, italic, underline, and bulleted and numbered lists, with keyboard shortcuts too.", 1500);
await click(ed);
await click(page.getByRole("button", { name: /^Text style/ }));
await click(page.getByRole("menuitem", { name: "Heading 1" }));
await type("Launch plan");
await page.keyboard.press("Enter");
await type("Goal: ship the ");
await click(btn("Bold"));
await type("beta");
await click(btn("Bold"));
await type(" to ");
await click(btn("Italic"));
await type("design partners");
await click(btn("Italic"));
await type(" by ");
await page.keyboard.press("Control+U");
await type("March 1");
await page.keyboard.press("Control+U");
await page.keyboard.press("Enter");
await click(page.getByRole("button", { name: /^Text style/ }));
await click(page.getByRole("menuitem", { name: "Heading 2" }));
await type("Workstreams");
await page.keyboard.press("Enter");
await click(btn("Bulleted list"));
await type("Onboarding flow");
await page.keyboard.press("Enter");
await type("Pricing page");
await page.keyboard.press("Enter");
await page.keyboard.press("Enter");
await click(btn("Numbered list"));
await type("Freeze scope");
await page.keyboard.press("Enter");
await type("Run beta");
await caption("Autosave", "Changes save automatically shortly after typing stops. Watch the status next to the title: <i>Saving… → Saved</i>.");
await saved();
await shot("editor");
await caption("Persistence", "Reloading the page proves it: the title, content and formatting come back from PostgreSQL.", 1000);
await page.reload();
await page.waitForLoadState("networkidle");
await ed.locator("h1").waitFor();
await moveTo(ed.locator("h2"));
await caption("Persistence", "Content is stored as structured editor JSON, validated on the server against an allow-list, so formatting survives exactly.");
const docUrl = page.url();

// ───────────────────────── 5. Import ─────────────────────────
await page.goto(`${BASE}/`);
await page.waitForLoadState("networkidle");
await click(visible(page.getByRole("button", { name: "Import file" })));
await caption("File import", "Import accepts <code>.txt</code> and <code>.md</code> files up to 1 MB, and the dialog says so. Files are checked in the browser and again on the server.");
await page.getByTestId("import-input").setInputFiles({ name: "report.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") });
await page.getByRole("alert").waitFor();
await caption("File import", "An unsupported file, here a PDF, is rejected with a clear message.");
await shot("import-reject");
await page.getByTestId("import-input").setInputFiles(path.join(FIXTURES, "roadmap.md"));
await page.waitForURL(/\/documents\/[0-9a-f-]+$/);
await page.waitForLoadState("networkidle");
await ed.locator("h1").waitFor();
await caption("File import", "A Markdown file becomes a new editable document: headings, bold, italics and both list types are converted into real rich text.");
await shot("imported");
await click(ed.locator("ol > li").last());
await page.keyboard.press("End");
await type(" and ship");
await saved();
await caption("File import", "It is immediately editable and autosaves like any other document.", 1500);

// ───────────────────────── 6. Share ─────────────────────────
await page.goto(docUrl);
await page.waitForLoadState("networkidle");
await ed.locator("h1").waitFor();
await click(visible(page.getByRole("button", { name: /^Share/ })));
await caption("Sharing", "Only the owner can share. Sarah gives Jordan <i>Can edit</i> access to <i>Product launch plan</i>.", 1500);
await click(page.getByRole("button", { name: "Share with Jordan Lee" }));
await page.getByRole("combobox", { name: "Permission for Jordan Lee" }).waitFor();
await caption("Sharing", "The share is saved to the database, and a confirmation appears.");
await shot("share");
await page.keyboard.press("Escape");
await wait(500);

// ───────────────────────── 7. Recipient ─────────────────────────
await page.goto(`${BASE}/`);
await page.waitForLoadState("networkidle");
await caption("Switch user", "Next, switch to Jordan using the demo account menu.", 1500);
await switchUser("Jordan Lee");
await click(visible(page.getByRole("link", { name: /Shared with me/ })));
await page.waitForURL(/\/shared$/);
await caption("Recipient", "Jordan now sees the document under <i>Shared with me</i>, with Sarah as owner and a <i>Can edit</i> badge.");
await shot("jordan-shared");
await click(page.getByRole("link", { name: "Product launch plan", exact: true }).first());
await page.waitForURL(/\/documents\//);
await page.waitForLoadState("networkidle");
await click(ed.locator("ol > li").last());
await page.keyboard.press("End");
await page.keyboard.press("Enter");
await type("Collect feedback (added by Jordan)");
await saved();
await caption("Recipient", "Jordan's edit autosaves to the same document.", 1500);
await click(visible(page.getByRole("button", { name: /^Share/ })));
await caption("Recipient", "Jordan can see who has access but cannot change it. Only the owner can manage sharing.");
await page.keyboard.press("Escape");
await wait(400);

// ───────────────────────── 8. Access denied ─────────────────────────
await caption("Access control", "Now Jordan opens the direct link to Sarah's <i>Q3 planning notes</i>, which was never shared with Jordan.", 1500);
await page.goto(`${BASE}${q3Href}`);
await page.waitForLoadState("networkidle");
await caption("Access control", "The server refuses: the document's content never reaches Jordan's browser, even with the exact URL.");
await shot("denied");

// ───────────────────────── 9. View-only ─────────────────────────
await page.goto(`${BASE}/`);
await page.waitForLoadState("networkidle");
await switchUser("Sarah Chen");
await page.goto(docUrl);
await page.waitForLoadState("networkidle");
await ed.locator("h1").waitFor();
await moveTo(ed.locator("ol > li").last());
await caption("Roles", "Back as Sarah, Jordan's edit is there. Sarah now downgrades Jordan to <i>Can view</i>.", 1500);
await click(visible(page.getByRole("button", { name: /^Share/ })));
const perm = page.getByRole("combobox", { name: "Permission for Jordan Lee" });
await moveTo(perm);
await perm.selectOption("view");
await page.getByText("Jordan Lee can now only view this document").waitFor();
await caption("Roles", "The permission change is saved immediately.", 1500);
await page.keyboard.press("Escape");
await page.goto(`${BASE}/`);
await page.waitForLoadState("networkidle");
await switchUser("Jordan Lee");
await page.goto(docUrl);
await page.waitForLoadState("networkidle");
await ed.locator("h1").waitFor();
await caption("Roles", "For Jordan the editor is now read-only, with a notice explaining why. The server also rejects any save attempt from a viewer.");
await shot("view-only");

// ───────────────────────── 10. Title cards ─────────────────────────
await card({
  kicker: "How it works",
  title: "One access check guards every read and write",
  body: `<ul>
    <li>Tables: <code>users</code>, <code>documents</code> (content as JSONB + plain text for search), <code>document_shares</code> (one row per document and user, <code>edit</code> or <code>view</code>)</li>
    <li>Server Actions get the user from an HMAC-signed cookie, never from request parameters</li>
  </ul>
<pre>async function resolveAccess(db, documentId, userId) {
  const [row] = await db.select({ ownerId, permission })
    .from(documents).leftJoin(documentShares, /* this user's share */)
    .where(eq(documents.id, documentId)).limit(1);
  if (!row) throw new DocumentError("NOT_FOUND", …);
  if (row.ownerId === userId) return "owner";
  if (row.permission) return row.permission;      // "edit" | "view"
  throw new DocumentError("FORBIDDEN", …);
}</pre>`,
  ms: 18_000,
});
await card({
  kicker: "Key decisions",
  title: "Choices made to keep the slice small but solid",
  body: `<ul>
    <li><b>Drizzle, not Prisma</b>: the same SQL migrations run on Neon in production and on embedded PGlite locally and in tests, so nothing needs installing</li>
    <li><b>Server Actions, not a REST API</b>: typed end to end, with access checks in one service layer</li>
    <li><b>Editor JSON, not HTML</b>: lossless, validated against an allow-list, no stored-HTML XSS surface</li>
    <li><b>Autosave</b>: debounced, one save in flight, skips unchanged content, with a visible status and Retry</li>
  </ul>`,
  ms: 16_000,
});
await card({
  kicker: "Scope",
  title: "Deliberately deprioritized",
  body: `<ul>
    <li><b>Real authentication</b>: a clearly labelled demo account picker instead</li>
    <li><b>Real-time co-editing</b>: concurrent edits are last-write-wins today</li>
    <li><b>Version history, comments, export</b>, and DOCX/PDF import</li>
  </ul>
  <div class="s">Next with 2–4 more hours: warn before overwriting someone else's newer save, snapshot-based version history with restore,
  Markdown export, and CI running lint, typecheck and both test suites on every push.</div>`,
  ms: 16_000,
});
await card({
  kicker: "AI workflow",
  title: "Built with Claude Code, verified by tests",
  body: `<ul>
    <li><b>Sped up</b>: scaffolding, reading the Next.js 16 docs shipped in the repo, test suites, deployment setup</li>
    <li><b>Changed</b>: generated UI imports from the wrong package; a JSONB key-order bug (caught by a unit test);
      editor data that broke Server Action serialization (caught by E2E); a Neon URL parameter fixed before deploy</li>
    <li><b>Rejected</b>: Prisma, storing HTML, keeping a framework caching mode that fights per-user pages</li>
    <li><b>Verified</b>: 28 Vitest tests on a real Postgres engine; 8 Playwright journeys, desktop and mobile, all passing against the live deployment</li>
  </ul>
  <div class="s">This video was recorded by a Playwright script (<code>scripts/record-walkthrough.mjs</code>) driving the live app.</div>`,
  ms: 20_000,
});
await card({
  kicker: "Try it",
  title: BASE.replace(/^https?:\/\//, ""),
  body: `<ul>
    <li>Sign in as <b>Alex Morgan</b>, <b>Sarah Chen</b> or <b>Jordan Lee</b> (passwordless demo accounts)</li>
    <li>Source, setup instructions and notes: <code>github.com/mubashir-devs/dovia</code></li>
  </ul>
  <div class="s">Thanks for watching.</div>`,
  ms: 7_000,
});

const video = page.video();
await context.close();
await browser.close();
const file = path.join(OUT, "dovia-walkthrough.webm");
fs.renameSync(await video.path(), file);
console.log(file);
