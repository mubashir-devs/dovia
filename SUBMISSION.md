# Submission — Dovia

| Item | Value |
| --- | --- |
| **Project name** | Dovia |
| **Description** | A collaborative document editor inspired by Google Docs: rich-text editing with autosave, `.txt`/`.md` import, and owner-controlled sharing (edit or view) enforced on the server, all persisted in PostgreSQL. |
| **Live application URL** | _Not deployed yet. Add the URL here after following [README → Deployment](README.md#deployment)._ |
| **Source code** | https://github.com/mubashir-devs/dovia _(git remote `origin`; confirm the latest commit is pushed)_ |
| **README** | [README.md](README.md) |
| **Architecture** | [ARCHITECTURE.md](ARCHITECTURE.md) |
| **AI workflow** | [AI_WORKFLOW.md](AI_WORKFLOW.md) |
| **Walkthrough video** | _TODO: add the video URL_ |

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
- Tests: **27 Vitest** (business logic on a real Postgres engine) and **6 Playwright** E2E journeys, all passing

## Known limitations

- Demo authentication only (no passwords or sign-up)
- Last-write-wins when two people edit at once; no real-time sync or presence
- No version history, comments or export (P2, not started)
- Sharing only with existing users; no invites or public links
- Substring search and up to 200 documents per view (no pagination)
- Not yet deployed (no hosting or database credentials were available during the build)

## Future improvements

1. Real authentication (Auth.js, Clerk or Supabase Auth) with invite-by-email sharing
2. Real-time collaboration with Yjs and Tiptap Collaboration, with presence avatars
3. Version history (snapshot on save, with restore) and comments
4. Optimistic concurrency (`updated_at` precondition) to warn about overwrites until real-time sync exists
5. Postgres full-text search (`tsvector` and a GIN index) and pagination
6. DOCX import, and PDF/DOCX export
7. CI pipeline running lint, typecheck, Vitest and Playwright on every PR

## Walkthrough recording checklist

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
