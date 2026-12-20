# Dovia — Architecture

## Overview

```
Browser (React client components)
  │  Tiptap editor · autosave hook · dialogs
  │  calls Server Actions (POST, same origin)
  ▼
Next.js server (App Router)
  ├─ Server Components    pages read data directly (no client-side fetching)
  ├─ Server Actions       src/app/actions.ts — authenticate → validate → call service
  ├─ lib/auth.ts          demo session: HMAC-signed cookie → current user
  ├─ lib/documents/       service.ts: business rules and ALL access control
  │                       content.ts: validation of untrusted editor JSON
  └─ lib/import/          file checks + TXT/Markdown → editor JSON
  ▼
Drizzle ORM ──► PostgreSQL (hosted)   or   PGlite (embedded Postgres, local/dev/tests)
```

**Production:** Vercel (serverless functions, `iad1`) connects to Neon Postgres (AWS `us-east-1`) over TLS.

```
GitHub main ──push──► Vercel build: npm run build:deploy
                        ├─ db:migrate  → Neon (direct URL, DATABASE_URL_UNPOOLED)
                        ├─ db:seed     → Neon (idempotent demo users + sample docs)
                        └─ next build
Browser ──HTTPS──► dovia-ten.vercel.app ──► Next.js functions ──TLS, pooled──► Neon (DATABASE_URL)
```

There is no separate API server. The UI calls typed Server Actions, and pages are Server Components that query through the same service layer. Next.js is the only runtime.

## Frontend structure

- **Route groups.**
  - `(dashboard)` shares a layout with the sidebar, search and user menu across `/`, `/mine` and `/shared`. Each view is a real route, so the active state, back button and deep links work. All three render `DocumentBrowser` with a different `view`.
  - `/documents/[id]` has its own full-width, Docs-style shell: title bar, toolbar, and a centered 816 px "page".
  - `/login` is the demo account picker.
- **Server vs. client.** Lists, previews and timestamps render on the server. Client components are kept to interactive islands: editor, toolbar, dialogs, search box, user menu and row actions.
- **Search.** The input debounces (250 ms), then calls `router.replace('?q=…')`. The server component re-queries, so search runs on the server over title **and** content.
- **UI kit.** shadcn/ui (the `base-nova` style, built on Base UI primitives) with Tailwind v4 tokens. Neutral palette, one brand blue used sparingly (logo, active nav, focus, links). The document page has its own typography (`.dovia-prose` in `globals.css`).
- **Feedback.** Sonner toasts for success and failure, `loading.tsx` skeletons, `error.tsx` boundaries with retry, empty states for each view, confirmation dialogs for destructive actions, and `aria-live` save status.

## Backend architecture

`src/lib/documents/service.ts` is the only module that touches document tables.

- Every function takes `(db, …, actingUserId)` and enforces the rules itself.
- It has no Next.js imports, so tests call it directly against a real Postgres engine.

Server Actions are a thin layer on top:

1. `requireUser()`: who is calling, taken from the signed cookie and never from a parameter.
2. Zod or input parsing.
3. The service call.
4. Map `DocumentError` (`NOT_FOUND`, `FORBIDDEN`, `INVALID`) to `{ ok: false, error }` for the UI. Unexpected errors are logged and returned as a generic message.

## Database schema

```
users
  id uuid PK · name · email UNIQUE · created_at

documents
  id uuid PK · title · content jsonb (Tiptap JSON) · plain_text (derived)
  owner_id → users ON DELETE CASCADE · last_edited_by_id → users ON DELETE SET NULL
  created_at · updated_at
  INDEX (owner_id, updated_at)

document_shares
  id uuid PK · document_id → documents ON DELETE CASCADE · user_id → users ON DELETE CASCADE
  permission text CHECK IN ('edit','view') DEFAULT 'edit' · created_at
  UNIQUE (document_id, user_id) · INDEX (user_id)
```

- **Sharing is a join table**, not an array column. That gives referential integrity, one row per (document, user), cheap "Shared with me" lookups through the `user_id` index, and a place to store the permission.
- **`plain_text`** is derived on the server on every write. It powers search and dashboard previews without parsing JSON in SQL.
- **`last_edited_by_id`** lets the editor show "Last edit by Sarah" on shared documents.
- **Migrations.** Generated as SQL by drizzle-kit (`drizzle/0000_init.sql`), committed, and applied by `scripts/migrate.ts`. The same files run against hosted Postgres in production and PGlite in dev and tests. In production they run during the Vercel build, over the direct connection (`DATABASE_URL_UNPOOLED`) when it's set, and Drizzle records applied migrations in `drizzle.__drizzle_migrations`.

### Hosted Postgres connection details

- **Pooling.** The app connects through Neon's PgBouncer pooler (`DATABASE_URL`, transaction mode). The `postgres` driver runs with `prepare: false`, because server-side prepared statements don't survive transaction-mode pooling. Each function instance keeps at most `DB_POOL_MAX` (default 5) connections, cached on `globalThis`.
- **TLS.** `sslmode=require` in the URL is handled natively by the driver.
- **libpq-only URL parameters.** Provider connection strings include parameters such as `channel_binding=require`. The driver forwards any URL parameter it doesn't recognise to the server as a startup setting, which Postgres rejects. `splitPgUrl()` in `src/db/client.ts` moves `channel_binding`, `target_session_attrs` and `require_auth` into driver options instead. This was found by reading the driver source before the first deploy, and it's covered by a unit test.

## Document persistence strategy

- **Format.** Content is stored as **ProseMirror/Tiptap JSON** in a `jsonb` column. It's lossless for every mark and node the editor supports, structured, and safe to render: there's no HTML to sanitize, since the editor rebuilds the DOM from the schema.
- **Server validation** (`content.ts`) runs on every write. It requires a `doc` root and only allows whitelisted node and mark types. It caps the size at 1 MB serialized and the nesting depth at 40. Imported links are limited to http, https and mailto.
- **Autosave** (`use-autosave.ts`):
  - Each edit only marks the document dirty, so there's no serialization per keystroke.
  - 900 ms after the last edit, it serializes **once** and compares the result to the last saved snapshot. Identical content is not sent.
  - Only one request is in flight at a time. Edits made during a save are coalesced into the next save.
  - On failure, the payload is kept and merged under any newer edits. The status turns to error with a Retry button and a toast.
  - It also flushes when the tab is hidden, warns on `beforeunload`, and saves on `Ctrl/⌘+S`.
- **The server avoids no-op writes.** `updateDocument` compares the incoming content to the stored content with a **key-order-independent** comparison, because `jsonb` doesn't preserve key order, so a plain `JSON.stringify` comparison would always differ. If nothing changed, the row and `updated_at` are left alone.
- **Concurrency is last-write-wins.** This is a deliberate scope decision, documented as a limitation.

## Sharing and access control

All checks live in `resolveAccess(db, documentId, userId)`, which returns `owner`, `edit` or `view`:

1. If the id isn't a UUID, or the document doesn't exist: `NOT_FOUND`, which renders a 404.
2. If `owner_id = user`: **owner**.
3. If a `document_shares` row exists: its **permission**.
4. Otherwise: `FORBIDDEN`, which renders the *You don't have access* page. The document's content is never sent to the browser.

| Operation | Owner | Edit | View | No access |
| --- | :-: | :-: | :-: | :-: |
| Open / read, see collaborators | ✓ | ✓ | ✓ | ✗ |
| Edit content / rename | ✓ | ✓ | ✗ | ✗ |
| Share / change permission / revoke | ✓ | ✗ | ✗ | ✗ |
| Delete | ✓ | ✗ | ✗ | ✗ |

- **Listing** queries return only rows where the user is the owner or has a share row, so the filtering happens in SQL, not in the browser.
- **The UI mirrors these rules** (hidden menu items, a read-only editor, an owner-only share form), but every action is re-checked on the server. The tests call the service directly as unauthorized users to prove it.
- **Sharing rules.** Sharing with yourself or with an unknown user is rejected. Re-sharing updates the permission in place (an upsert on the unique constraint). Deleting a document cascades to its shares.

**Authentication (demo only).** The session cookie holds `userId.HMAC-SHA256(userId, SESSION_SECRET)`, with `httpOnly`, `SameSite=Lax`, and `Secure` in production. It's verified with `timingSafeEqual`. Users can't forge someone else's id, but there are no passwords. Production would swap `lib/auth.ts` for a real identity provider. Nothing else depends on how the user id is obtained.

## File-import implementation

1. **Client:** `checkImportFile(name, size)` gives instant feedback: extension in `.txt`, `.md` or `.markdown`; size above 0 and at most 1 MB.
2. **Server Action** `importDocumentAction(formData)`:
   - Runs the same check again, since the client is never trusted.
   - Decodes with `TextDecoder('utf-8', { fatal: true })`, rejecting invalid UTF-8 and NUL bytes (binary files).
   - Normalizes line endings and strips the BOM.
3. **Conversion** to Tiptap JSON, with no HTML step in between:
   - **TXT:** blank lines become paragraphs; single newlines become hard breaks.
   - **Markdown:** `marked.lexer` produces a token tree, which a small mapper turns into nodes and marks:
     - nested lists, numbered-list start values, links (unsafe schemes dropped), code blocks, quotes, rules
     - H4 and deeper are clamped to H3
     - tables and HTML degrade to plain text
4. The result goes through `createDocument`, which runs the **same content validation as autosave**. The title comes from the file name. The client then redirects to the editor and shows a toast.

The raw file is never stored. Server Action bodies are allowed up to 2 MB (`next.config.ts`) to cover the 1 MB file cap plus encoding.

## Important engineering decisions

| Decision | Why |
| --- | --- |
| **Drizzle instead of Prisma** | The same schema and SQL migrations run on hosted Postgres **and** on PGlite. That gives zero-install local dev and tests against a real Postgres engine (no mocks, no SQLite dialect drift). Prisma can't target PGlite cleanly. |
| **PGlite for dev and tests, Postgres in production** | Reviewers can `npm install && npm run db:setup && npm run dev` with no database install. The production driver path was also exercised end-to-end over the Postgres wire protocol (see AI_WORKFLOW.md). A `pglite:` URL is refused on Vercel to prevent ephemeral-disk data loss. |
| **`cacheComponents` disabled** | The Next 16 template enables it. Every page here reads the session cookie and is per-user, so a static shell gives little benefit and would need `use cache: private` and Suspense around every read. Fully dynamic rendering is simpler and correct. |
| **Server Actions, not REST routes** | Typed end to end, no client fetch layer, same-origin POST with Next's built-in action protections. |
| **JSON content, not HTML** | Lossless, structured, validated against a whitelist, and no XSS surface from stored HTML. |
| **Permission column (`edit`/`view`)** | Cheap to add, and it makes access control meaningful beyond a single boolean. Enforced on the server. |

## Scope tradeoffs

- **Done (P0 and P1):** everything listed in the README feature table, plus view-only permission, revoke, delete, content search and previews, plus 28 unit/integration tests and 8 E2E tests (7 desktop, 1 mobile). All 8 E2E tests pass against the live production deployment.
- **Not done (P2):** version history, comments, real-time presence and collaborative editing (would need Yjs and a WebSocket provider), PDF export.
- **Not done (production hardening):** real authentication, rate limiting, pagination, full-text search index, optimistic-concurrency conflict detection.
