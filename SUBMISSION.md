# Submission — Dovia

| Item | Value |
| --- | --- |
| **Project name** | Dovia |
| **Description** | A collaborative document editor inspired by Google Docs: rich-text editing with autosave, `.txt`/`.md` import, and owner-controlled sharing (edit or view) enforced on the server, all persisted in PostgreSQL. |
| **Live application URL** | **https://dovia-ten.vercel.app** (Vercel + Neon Postgres; verified, see below) |
| **Source code** | https://github.com/mubashir-devs/dovia (branch `main`) |
| **README** | [README.md](README.md) |
| **Architecture** | [ARCHITECTURE.md](ARCHITECTURE.md) |
| **AI workflow** | [AI_WORKFLOW.md](AI_WORKFLOW.md) |
| **Walkthrough video** | **https://drive.google.com/file/d/1xSEWXOnB2gcn_5ccrnusE-D6wcBkFGkc/view?usp=sharing** (4:55, captioned, no voice-over; also in [VIDEO_LINK.txt](VIDEO_LINK.txt)). Recorded on the live app by [`scripts/record-walkthrough.mjs`](scripts/record-walkthrough.mjs). |
| **Screenshots** | [screenshots/](screenshots/README.md): real captures of the app (local production build) |

## Demo credentials

Passwordless demo sign-in: choose an account on `/login`. Switch accounts from the avatar menu.

| User | Email | Starting state |
| --- | --- | --- |
| Alex Morgan | alex@example.com | Owns *Welcome to Dovia*, shared with Sarah |
| Sarah Chen | sarah@example.com | Owns *Q3 planning notes*, has *Welcome to Dovia* shared with her |
| Jordan Lee | jordan@example.com | No documents (use for access-denied checks) |

⚠️ This authentication is for demonstration only and is not production-grade.

## Reviewer checklist

- [ ] Sign in as **Alex**. The dashboard shows Recent, My documents and Shared with me.
- [ ] **New document**: rename the title, then type with bold, italic, underline, H1, H2, bulleted and numbered lists.
- [ ] Watch *Saving… → Saved*, then **refresh**. Content and formatting are intact.
- [ ] **Import file**: upload a `.md` file. You're taken to an editable document with headings and lists preserved. A `.pdf` is rejected with a clear message.
- [ ] **Share** a document with Sarah (*Can edit*). A confirmation toast appears.
- [ ] Switch to **Sarah**. The document is under **Shared with me**, labeled *Can edit*. She edits, and the change persists.
- [ ] As Sarah, open **Share**: it's read-only (only the owner can change access).
- [ ] Switch to **Jordan** and paste the document URL: *You don't have access to this document*.
- [ ] Share a document with Jordan as *Can view*. Jordan gets a read-only editor with a notice.
- [ ] Search by a word inside a document's body.

## Supported functionality

- Dashboard: sidebar nav, My documents and Shared with me, search (title and content), recently-edited cards, owner and last-modified columns, access badges, empty, loading and error states
- Create, rename, delete (owner only, confirmed), open and reopen documents
- Rich text: bold, italic, underline, strikethrough, inline code, H1–H3, paragraph, bulleted and numbered lists, quote, divider, undo/redo, keyboard shortcuts
- Debounced autosave with saving, saved and error indicators, Retry, `Ctrl/⌘+S`, and an unsaved-changes guard
- TXT and Markdown import (≤ 1 MB, validated on client and server)
- Sharing with **Can edit** / **Can view**, change permission, revoke. Enforced on the server, with access-denied handling.
- PostgreSQL persistence via committed SQL migrations, plus an idempotent seed
- Tests: **28 Vitest** (business logic on a real Postgres engine) and **8 Playwright** E2E journeys (7 desktop + 1 mobile). All pass locally, and **all 8 pass against the live production deployment**.

## Verification results

| Check | Where | Result |
| --- | --- | --- |
| TypeScript (`npm run typecheck`) | local | ✅ pass |
| ESLint (`npm run lint`) | local | ✅ pass |
| Vitest (`npm test`) | local, PGlite | ✅ 28 / 28 |
| Playwright (`npm run test:e2e`) | local production build | ✅ 8 / 8 |
| Production build | Vercel | ✅ ready (migrations and seed ran against Neon during the build) |
| Playwright against **https://dovia-ten.vercel.app** | production, Neon | ✅ 8 / 8 |
| Console errors, page errors, 5xx while browsing production | production | ✅ none |
| Vercel runtime logs (errors/fatal) | production | ✅ 0 |

What the production E2E run covers:

- login redirect
- create, format (H1, bold, underline, bullet and numbered lists), rename, autosave, **reload**, verify
- Alex shares with Sarah → Sarah sees it in *Shared with me* and edits → Jordan gets access denied at the direct URL
- Markdown import, TXT import, unsupported-file rejection
- read-only access for viewers
- mobile: navigation, no horizontal overflow, create, autosave, share

## Status: working, incomplete, next

**Working end to end, verified on production:** creating, renaming, editing and reopening documents with rich text; autosave; `.txt`/`.md` import; owner-controlled sharing with *Can edit* / *Can view*; *Shared with me*; access denial for users without a share; persistence in Neon Postgres.

**Optional stretch done:** role-based sharing permissions beyond basic access (*Can edit* vs *Can view*, enforced on the server).

**Incomplete or not started (deliberately deprioritized):** real authentication, real-time co-editing, version history, comments, export, DOCX/PDF import. Details below.

**With another 2–4 hours I would build:**

1. An overwrite warning: send the `updated_at` the client last saw with each save, and ask before replacing someone else's newer save (about 1 hour)
2. Version history: a snapshot on each meaningful save, with a list and a one-click restore (1–2 hours)
3. Markdown export, reusing the import mapping in reverse (about 30 minutes)
4. A CI workflow running lint, typecheck, Vitest and Playwright on every push (about 30 minutes)

## Known limitations

- Demo authentication only (no passwords or sign-up)
- Last-write-wins when two people edit at once; no real-time sync or presence
- No version history, comments or export (P2, not started)
- Sharing only with existing users; no invites or public links
- Substring search and up to 200 documents per view (no pagination)
- The live demo uses shared demo accounts, so documents created by one visitor are visible to others signed in as the same user
- Running the E2E suite against production creates test documents in the demo accounts

## Future improvements

1. Real authentication (Auth.js, Clerk or Supabase Auth) with invite-by-email sharing
2. Real-time collaboration with Yjs and Tiptap Collaboration, with presence avatars
3. Version history (snapshot on save, with restore) and comments
4. Optimistic concurrency (`updated_at` precondition) to warn about overwrites until real-time sync exists
5. Postgres full-text search (`tsvector` and a GIN index) and pagination
6. DOCX import, and PDF/DOCX export
7. CI pipeline running lint, typecheck, Vitest and Playwright on every PR

## Walkthrough recording checklist (for a narrated re-recording)

1. Intro (≈15 s): what Dovia is, and the stack in one sentence
2. Sign in as Alex. Point out the demo-auth notice and the user switcher.
3. Dashboard tour: Recent, My documents, Shared with me, search
4. Create a document, rename it, format text (headings, lists, B/I/U). Show the save status, then refresh to prove persistence.
5. Import a `.md` file, then edit it. Show a rejected `.pdf`.
6. Share with Sarah (Can edit) and with Jordan (Can view). Show the toast.
7. Switch to Sarah: Shared with me, open, edit, read-only share dialog.
8. Switch to Jordan: read-only editor. Open a non-shared document URL to show access denied.
9. Code tour (≈60 s): `service.ts` access checks, `actions.ts`, schema and migrations, tests
10. Run `npm test` and `npm run test:e2e` on camera. Close with the limitations and next steps.
