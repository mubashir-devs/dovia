# Dovia

**Live demo:** https://dovia-ten.vercel.app (sign in with any demo account; no password)
**Source:** https://github.com/mubashir-devs/dovia  
**Walkthrough video (4:55):** https://drive.google.com/file/d/1xSEWXOnB2gcn_5ccrnusE-D6wcBkFGkc/view?usp=sharing

Dovia is a collaborative document editor inspired by Google Docs, built as a 3-hour MVP. You can create rich-text documents, import `.txt` and `.md` files, and share documents with other users as editors or viewers. All access checks run on the server, and everything is stored in PostgreSQL.

> **Demo authentication only.** You sign in by picking a seeded demo account, with no password. The session cookie is HMAC-signed so it can't be forged, but this is **not** production-grade authentication. See [Known limitations](#known-limitations).

---

## Features

| Area | What works |
| --- | --- |
| **Dashboard** | Sidebar with *Recent*, *My documents* and *Shared with me*. Recently-edited cards with content previews. A document table showing owner, last modified and access badges (*Shared · n*, *Can edit*, *View only*). Search by title **and** content (press `/` to focus it). Empty, loading and error states. |
| **Documents** | Create, rename (inline in the editor or from the dashboard menu), delete (owner only, with a confirmation dialog), close and reopen. |
| **Editor** | Tiptap rich text: **bold**, *italic*, underline, strikethrough, inline code, Heading 1/2/3, paragraph, bulleted and numbered lists, quote, divider, undo/redo, clear formatting. Keyboard shortcuts and tooltips. |
| **Autosave** | Saves 900 ms after you stop typing, with one request in flight at a time. Unchanged content is never sent, and the server also skips no-op writes. Shows *Unsaved changes / Saving… / Saved* and an error state with **Retry**. `Ctrl/⌘+S` saves immediately, and the browser warns before you leave with unsaved changes. |
| **Import** | Import dialog with click-to-browse or drag-and-drop. Accepts `.txt`, `.md` and `.markdown` up to 1 MB, checked on both client and server. Rejects invalid UTF-8 and binary data. Markdown headings, lists, emphasis, links, quotes, code and rules become real rich text. After import you land in the editor. |
| **Sharing** | The owner opens **Share**, picks a demo user, chooses *Can edit* or *Can view*, and grants access. Permissions can be changed or revoked. Recipients see the document under *Shared with me*. Non-owners see who has access but can't change it. Users without access get an access-denied page, even with the direct URL. |
| **Persistence** | Users, documents, titles, rich-text JSON, ownership, shares and timestamps all live in PostgreSQL, so formatting survives refresh and restart. |

## Technology stack

- **Next.js 16** (App Router, Server Components, Server Actions), **React 19**, **TypeScript**
- **Tailwind CSS v4** with **shadcn/ui** components (Base UI primitives) and **Lucide** icons, plus **Sonner** toasts
- **Tiptap 3** (ProseMirror) rich-text editor
- **PostgreSQL** through **Drizzle ORM**:
  - production: any hosted Postgres (Supabase, Neon, …) via the `postgres` driver
  - local dev and tests: **PGlite**, a real Postgres compiled to WASM, so there's nothing to install
- **Zod** for server-side validation, **marked** for Markdown parsing
- **Vitest** (unit and integration tests against a real Postgres engine) and **Playwright** (end-to-end tests)

## Prerequisites

- Node.js **20.9+** (developed on Node 26)
- npm
- Nothing else for local development. For deployment you need a hosted PostgreSQL database.

## Installation and local development

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env.local
#    then set SESSION_SECRET to a random value, e.g.:
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"

# 3. Create the schema and seed demo users (run before `npm run dev`)
npm run db:migrate
npm run db:seed          # idempotent; safe to re-run
#    (or both at once: npm run db:setup)

# 4. Start the app
npm run dev              # http://localhost:3000
```

By default `DATABASE_URL="pglite:./.data/pglite"` stores an embedded Postgres in `./.data/` (git-ignored). To use a real Postgres locally instead, set `DATABASE_URL=postgresql://…` and run the same commands.

> PGlite allows **one process** to open a data directory at a time. Stop `npm run dev` before running `db:migrate` or `db:seed` against the same PGlite folder.

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Production: **yes** | `postgresql://…` for hosted Postgres. `pglite:<dir>` for embedded local storage (the default is `pglite:./.data/pglite`). On Vercel, a `pglite:` URL is refused at startup so data can never land on an ephemeral disk. |
| `DATABASE_URL_UNPOOLED` | No | Direct (non-pooled) Postgres URL. Migrations use it when set, because DDL is safest on a direct connection. Neon calls this the connection string with pooling turned off. `DIRECT_URL` is also accepted. |
| `SESSION_SECRET` | Production: **yes** | 16+ random characters, used to sign the demo session cookie. In development a fixed insecure fallback is used if it's unset. |
| `DB_POOL_MAX` | No | Max Postgres connections per server instance (default 5). |

See [`.env.example`](.env.example).

## Database

- **Schema:** [`src/db/schema.ts`](src/db/schema.ts). The tables are `users`, `documents` and `document_shares`, with FKs, cascades, a unique `(document_id, user_id)` constraint, a permission CHECK, and indexes. See [ARCHITECTURE.md](ARCHITECTURE.md#database-schema).
- **Migrations:** SQL files in [`drizzle/`](drizzle/), committed.
  - `npm run db:migrate` applies pending migrations to whatever `DATABASE_URL` points at (Postgres or PGlite).
  - After changing the schema, run `npm run db:generate` to create a new migration.
- **Seed:** `npm run db:seed` upserts the demo users by email and, on first run only, creates two sample documents. One of them, *Welcome to Dovia*, is owned by Alex and shared with Sarah. Running it again changes nothing.

## Demo accounts

| Name | Email | Seeded data |
| --- | --- | --- |
| **Alex Morgan** | alex@example.com | Owns *Welcome to Dovia* (shared with Sarah, can edit) |
| **Sarah Chen** | sarah@example.com | Owns *Q3 planning notes*. Sees *Welcome to Dovia* under **Shared with me** |
| **Jordan Lee** | jordan@example.com | Has no documents. Useful for checking that unauthorized access is blocked |

**To sign in:** open the app and choose *Continue as …* on the sign-in page. No password is needed.

**To switch users:** click the avatar (bottom of the sidebar, or top-right in the editor) and pick another demo user. The current user is shown with their name and email and marked with a check.

**Suggested walkthrough:**

1. As Alex, open *Welcome to Dovia* and click **Share**. Sarah already has access.
2. Create a document and share it with Jordan as *Can view*.
3. Switch to Jordan and open it: you get a read-only editor with a notice.
4. Switch to Sarah: Alex's document isn't visible, and pasting its URL shows *You don't have access*.

## Testing

```bash
npm test             # Vitest: 28 unit/integration tests (in-memory Postgres via PGlite)
npm run test:e2e     # Playwright: 8 browser journeys, desktop + mobile (needs Chromium; see below)
npm run typecheck    # tsc --noEmit
npm run lint         # ESLint
npm run build        # production build
```

- **Unit and integration tests** ([`tests/`](tests/)) run the **real SQL migrations** on an in-memory Postgres. They cover:
  - creating, updating and renaming documents
  - formatting surviving a database restart
  - no-op write skipping and search
  - sharing, view-only enforcement, revoking access
  - blocking unauthorized read, edit, delete and share
  - validation, seed idempotency
  - Markdown and text import conversion, and file validation
- **E2E tests** ([`e2e/`](e2e/)) build the app and serve it against a separate database (`.data/e2e`). They cover:
  - login redirect
  - create, format, autosave, reload, verify
  - share, recipient edits, a third user is blocked
  - Markdown import, TXT import, rejecting an unsupported file
  - read-only access for viewers
  - a **mobile** journey (Pixel 7 emulation): navigation, no horizontal overflow, create, autosave, share

  The first time, install the browser with `npx playwright install chromium`. To test a server that's already running, including production, set `E2E_BASE_URL`:

  ```bash
  E2E_BASE_URL=https://dovia-ten.vercel.app npm run test:e2e
  ```

  ⚠️ Running the suite against a deployment creates real test documents in that database (in the demo accounts).

## Deployment

**Status: deployed and verified.** https://dovia-ten.vercel.app

| Part | Service | Details |
| --- | --- | --- |
| Hosting | **Vercel** (Hobby), project `dovia` | Auto-deploys on every push to `main`. Functions run in `iad1` (Washington, D.C.). |
| Database | **Neon** Postgres (free plan), project `dovia` | Branch `production`, region AWS `us-east-1`. TLS required (`sslmode=require`, `channel_binding=require`). |
| Build | `npm run build:deploy` | `db:migrate` (over the direct URL), then `db:seed` (idempotent), then `next build` |

Production environment variables on Vercel, all marked sensitive and applied to Production and Preview:

- `DATABASE_URL`: Neon **pooled** connection string (PgBouncer, transaction mode; the driver uses `prepare: false`)
- `DATABASE_URL_UNPOOLED`: Neon **direct** connection string, used for migrations
- `SESSION_SECRET`: 48 random characters

**Verified on the live URL** (with the real Neon database):

- the full Playwright suite passed **8/8**: desktop journeys plus a mobile journey
- a scripted browsing session found no console errors, no page errors and no 5xx responses
- Vercel runtime logs showed no errors

### Deploying your own copy

1. **Create a Neon project.** In *Connect*, copy the connection string twice: once with **Connection pooling on** (use it for `DATABASE_URL`) and once with it **off** (use it for `DATABASE_URL_UNPOOLED`). Supabase works too: use the *Transaction pooler* URI for `DATABASE_URL` and the *Direct connection* for `DATABASE_URL_UNPOOLED`.
2. **Import the GitHub repo in Vercel** (framework preset: Next.js).
   - Set the **Build Command** to `npm run build:deploy`.
   - Add the three environment variables above. Generate the secret with:
     ```bash
     node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
     ```
3. **Deploy.** Migrations and the demo seed run during the build, so the first deploy creates the schema and the demo users.

Any Node 20+ host works the same way: run `npm run build:deploy && npm start` with the same variables.

**Safety checks built into the app:**

- A `pglite:` database URL is refused on Vercel, so data can never land on an ephemeral disk.
- The `.env.example` placeholder `SESSION_SECRET` is refused in production.
- No secrets are committed: `.env*` is git-ignored except `.env.example`.

## Supported upload formats

| Format | Extensions | Notes |
| --- | --- | --- |
| Plain text | `.txt` | Blank lines become paragraphs; single newlines become line breaks |
| Markdown | `.md`, `.markdown` | Headings (H4+ become H3), bold, italic, strikethrough, inline code, links (http, https, mailto only), bullet, numbered and nested lists, quotes, code blocks, horizontal rules. Tables and HTML are imported as plain text, images as `[image: alt]`. |

Limits: 1 MB, UTF-8 text. DOCX and PDF aren't supported.

## Known limitations

- **Demo authentication:** no passwords, sign-up, or rate limiting. Anyone with the URL can sign in as a demo user.
- **No real-time collaboration:** two people editing the same document at once means **the last save wins**. There's no live cursor or presence, and changes from others appear on reload.
- **No version history, comments or export.** These were P2 items and weren't started.
- **Sharing is limited to existing (seeded) users.** There are no email invites or link sharing.
- **Search** is a case-insensitive substring match (`ILIKE`). It's fine for demo scale, but large datasets would need a full-text index.
- **The dashboard lists up to 200 documents per view,** with no pagination.
- **Local PGlite is single-process.** Use real Postgres for anything multi-instance.
- **Mobile:** layouts are responsive, but on narrow screens the editor toolbar scrolls horizontally.
- **Shared demo data:** the live demo uses shared demo accounts, so anything a visitor creates is visible to the next visitor who signs in as the same user.

## Project structure

```
src/
  app/
    (dashboard)/        Recent, My documents, Shared with me + layout, loading, error
    documents/[id]/     editor page (server-side access check) + loading, error
    login/              demo account picker
    actions.ts          Server Actions (auth → validation → service)
  components/
    editor/             Tiptap editor, toolbar, autosave hook, share dialog, save indicator
    ui/                 shadcn/ui components
  db/                   schema, connection factory (Postgres | PGlite), seed data
  lib/
    auth.ts             demo session (signed cookie)
    documents/          service.ts (business rules + access control), content.ts (validation)
    import/convert.ts   file validation, TXT/Markdown → Tiptap JSON
drizzle/                SQL migrations
scripts/                migrate.ts, seed.ts, capture-screenshots.mjs, record-walkthrough.mjs
tests/                  Vitest
e2e/                    Playwright
```

See also: [ARCHITECTURE.md](ARCHITECTURE.md) · [AI_WORKFLOW.md](AI_WORKFLOW.md) · [SUBMISSION.md](SUBMISSION.md) · [VIDEO_SCRIPT.md](VIDEO_SCRIPT.md) · [screenshots/](screenshots/README.md)
