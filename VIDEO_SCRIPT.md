# Dovia — 5-minute walkthrough script

## Recorded version (published)

**Link:** https://drive.google.com/file/d/1xSEWXOnB2gcn_5ccrnusE-D6wcBkFGkc/view?usp=sharing (4:55)

The published video was recorded by [`scripts/record-walkthrough.mjs`](scripts/record-walkthrough.mjs) against **https://dovia-ten.vercel.app**. It has on-screen captions and title cards and **no voice-over**. Re-run it with `node scripts/record-walkthrough.mjs <baseUrl> <outDir>`. What it actually does on the live app:

1. Intro card: what Dovia is, and the stack
2. Login page (demo account picker), then sign in as **Sarah Chen**
3. Dashboard, *Shared with me*, *My documents*, and a content search for "roadmap"
4. **New document**, renamed *Product launch plan*: H1, bold, italic, underline, H2, bulleted and numbered lists. Autosave reaches *Saved*, then a **reload** shows everything persisted.
5. **Import**: the supported-types hint, a `.pdf` rejected with an error, then `e2e/fixtures/roadmap.md` imported as an editable document, edited and autosaved
6. **Share** *Product launch plan* with **Jordan Lee** (*Can edit*), with a confirmation toast
7. Switch to **Jordan**: the document appears under *Shared with me* (owner Sarah, *Can edit*). Jordan adds a list item and it autosaves. The share dialog is read-only for non-owners.
8. Jordan opens the direct URL of Sarah's unshared *Q3 planning notes* and gets **access denied**
9. Back as Sarah, Jordan's edit is visible. Sarah changes Jordan to *Can view*. As Jordan, the editor is now **read-only** with a notice.
10. Title cards: how access control works (`resolveAccess`), key decisions, deprioritized scope and the next 2–4 hours, AI workflow, and where to try it

Sarah and Jordan are used instead of Alex because Alex's production account also holds documents left by the automated E2E runs.

## Script for a narrated re-recording

The script below is for recording the walkthrough again with your own voice (Loom, YouTube or similar).

**Setup before recording**

- Open the live app at **https://dovia-ten.vercel.app** in a fresh private window, signed out.
- Have `e2e/fixtures/roadmap.md` and `e2e/fixtures/meeting-notes.txt` from the repo ready in a folder.
- Note: the demo accounts are shared. If earlier test documents clutter Alex's dashboard, delete them first, or record with whatever is there.
- Keep the GitHub repo open in a second tab for the code segment.
- Use a 1440×900 browser window, 100% zoom. Hide bookmarks and other personal tabs.

Timings are targets. The spoken text is a guide, not a script to read word for word.

---

### 0:00–0:30 · Introduction

**Show:** the sign-in page.

> "This is Dovia, a lightweight collaborative document editor inspired by Google Docs. In the next five minutes I'll show creating and formatting documents, autosave, importing files, and sharing between users. Then I'll explain how persistence and access control work on the server.
> It's a Next.js app backed by PostgreSQL. Sign-in is a demo account picker, deliberately not real authentication, and the app says so."

### 0:30–1:15 · Dashboard and document creation

**Do:**

1. Click **Continue as Alex Morgan**.
2. Point at the sidebar: **Recent**, **My documents**, **Shared with me**. Show the counts and the *Shared · 1* badge on *Welcome to Dovia*.
3. Type a word in **Search** to show it matches document content, not just titles. Clear it.
4. Click **New document**. You land in the editor.
5. Rename it in the title field to **Product launch plan**.

> "The dashboard separates what I own from what's been shared with me, and every row shows the owner and last-modified time. New documents open straight into the editor, and I can rename inline."

### 1:15–2:00 · Rich-text editing and autosave

**Do:**

1. Choose **Heading 1** from the style menu and type a heading.
2. Type a sentence and use **Bold**, *Italic* and Underline (toolbar, then `Ctrl+B` to show the shortcut).
3. Add a **Heading 2**, a bulleted list, then a numbered list.
4. Point at the status next to the owner label: *Unsaved changes → Saving… → Saved*.
5. **Refresh the page.** Everything is still there, including formatting.

> "Autosave runs shortly after I stop typing. Only one save is in flight at a time, and unchanged content is never sent. The server also skips writes when nothing changed. If a save fails, the status turns red with a Retry button. Content is stored as structured editor JSON, so formatting survives a refresh exactly."

### 2:00–2:30 · TXT and Markdown import

**Do:**

1. Go back to the dashboard and click **Import file**. Point out *Supported: .txt, .md · Max 1 MB*.
2. Drop `roadmap.md`. It opens with the heading, bold text and both lists intact.
3. Import `meeting-notes.txt`: blank lines become paragraphs. If time allows, show a `.pdf` being rejected with a clear message.

> "Files are validated in the browser and again on the server: extension, size, and that the content really is UTF-8 text. Markdown is converted directly into editor JSON, so it's immediately editable."

### 2:30–3:15 · Sharing between Alex and Sarah

**Do:**

1. Open *Product launch plan* and click **Share**.
2. Next to **Sarah Chen**, keep *Can edit* and click **Share**. A toast confirms it.
3. Open the account menu, then **Switch demo user → Sarah Chen**.
4. Open **Shared with me**. The document is there, labelled *Can edit*, with Alex as owner.
5. Open it, add a sentence, and wait for *Saved*. Open **Share**: Sarah can see who has access but can't change it.
6. Switch to **Jordan Lee** and paste the document URL: *You don't have access to this document*.

> "Only the owner can share. The recipient finds the document under Shared with me and can edit it. A user without access is turned away by the server, even with the direct link, and the content never reaches their browser."

### 3:15–4:00 · Persistence, database and access control

**Show:** the GitHub repo: `src/db/schema.ts`, then `src/lib/documents/service.ts` (`resolveAccess`).

> "There are three tables: users, documents, and document_shares. Sharing is a join table with a unique constraint per document and user, and a permission column for edit or view. Content is stored as JSONB, plus a derived plain-text column for search.
> Every read and write goes through one service function that works out whether you're the owner, an editor, a viewer, or nobody. Server Actions identify the user from a signed cookie, never from a request parameter. The UI hides what you can't do, but the server re-checks everything.
> In production this runs on Neon Postgres. Locally and in tests, the same SQL migrations run on PGlite, an embedded Postgres, so there's nothing to install."

### 4:00–4:40 · Architecture decisions and scope tradeoffs

> "A few deliberate decisions:
> - **Drizzle instead of Prisma**, so one set of migrations runs on hosted Postgres and on PGlite.
> - **Server Actions instead of a REST API**, so calls are typed end to end.
> - **JSON instead of HTML** for content, so it's lossless and validated against an allow-list.
>
> And what I left out to fit the timebox: real authentication, real-time co-editing (concurrent edits are last-write-wins today), version history and comments. Those are first on the roadmap. I'd add Yjs for collaboration and a real identity provider."

### 4:40–5:00 · AI-assisted development and testing

**Show:** a terminal running `npm test`, or the AI_WORKFLOW.md file.

> "I built this with Claude Code. AI_WORKFLOW.md documents what it generated, what I changed, and what I rejected. Automated tests caught real bugs along the way. Postgres JSONB reorders keys, which broke change detection. ProseMirror attributes didn't survive Server Action serialization. And a Neon connection-string parameter would have broken production.
> There are 28 integration tests against a real Postgres engine and 8 Playwright journeys, including TXT and Markdown import and a mobile run. All 8 pass against the live deployment on Vercel and Neon. Thanks for watching."

---

**After recording:** upload the video (YouTube *Unlisted*, Loom, or Google Drive with *Anyone with the link → Viewer*). Then put the link in `VIDEO_LINK.txt` and `SUBMISSION.md`.
