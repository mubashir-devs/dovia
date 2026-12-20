# AI Workflow

This document records how AI was used to build Dovia. It is meant to be specific and honest: every issue listed below actually happened during development.

## AI tools used

- **Claude Code** (Anthropic's agentic coding CLI, model **Claude Opus 5.5**), run inside VS Code. It worked directly in the repository: it inspected the environment, ran shell commands, wrote and edited files, ran tests and builds, drove a headless browser through Playwright, and reviewed screenshots.
- The product brief (scope, priorities, stack, documentation requirements) was written by the developer and given to Claude Code as the task specification.
- No other AI tools were used.

## How AI accelerated development

- **Environment discovery.** It found that Node wasn't on `PATH` (it was installed under `~/.local/node`), that there was no Postgres or Docker, and that the npm registry was reachable. That shaped the database decision (below) within the first few minutes.
- **Reading current framework docs instead of relying on memory.** The scaffold was Next.js 16.5, which ships its docs in `node_modules/next/dist/docs`. The assistant read them before writing code. The template enabled `cacheComponents`, which makes reading a cookie outside `<Suspense>` a build error, so it read the *Authentication with Cache Components* guide and chose to turn the flag off (reasoning in ARCHITECTURE.md). It also looked up the Server Action body-size limit (1 MB by default) before building file import, and raised it to 2 MB.
- **Scaffolding and boilerplate:** schema, migrations, service layer, Server Actions, UI components, the Markdown→Tiptap mapper, and test suites, all written in large coherent batches.
- **Tight feedback loop:** typecheck, unit tests, build, E2E and screenshots were run after each phase, not only at the end.

## AI-generated output that was modified

| What was generated | Problem found | Change |
| --- | --- | --- |
| `shadcn` CLI output (`base-nova` style) | Every component imported `cn` from an unrelated npm package named `"cn"` instead of `@/lib/utils`, and that package was added as a dependency. | Rewrote the imports, wrote `lib/utils.ts` with `clsx` + `tailwind-merge`, uninstalled `cn`. |
| `shadcn` Sonner wrapper | Depended on `next-themes`, but the app has no theme switching. | Simplified to a light-theme Toaster and removed the dependency. |
| `globals.css` from the CLI | `--font-sans: var(--font-sans)` referenced itself, so no font was applied. | Pointed it at the Inter font variable. |
| Service `updateDocument` (first version) | Compared old and new content with `JSON.stringify`. **The unit test "skips the write when nothing changed" failed**, because Postgres `jsonb` re-orders object keys, so identical documents never compared equal. | Added `canonicalJson` (key-sorted) for the comparison. |
| Autosave hook (first version) | **3 of 5 E2E tests failed** with the editor stuck on *"Invalid document content"*. Server logging (added for this) showed `attrs: expected record, received function`. The cause: ProseMirror builds `attrs` as null-prototype objects, and React's Server Action serializer doesn't treat them as plain data, so they arrived on the server as opaque references. The server validation correctly rejected them. | The client now sends `JSON.parse(serializedString)`, reusing the string it already builds for change detection. The validation-failure log line was kept for operations. |
| Autosave hook and rename dialog | ESLint (React Compiler rules) flagged a self-referencing `useCallback` and `setState` inside an effect. | Self-rescheduling now goes through a ref. The rename form state moved into a child that remounts on each open. |
| `client.ts` PGlite path | `next build` warned that `path.resolve(process.cwd(), …)` would trace the whole project into the server bundle. | Added the `turbopackIgnore` hint the warning suggests (the path is only used for local PGlite). |
| Default fallback `DATABASE_URL` | On review, an unset `DATABASE_URL` on Vercel would silently fall back to PGlite on an ephemeral disk, which the brief explicitly forbids. | `databaseUrl()` now throws on Vercel when the URL isn't Postgres. |
| E2E sharing test | Clicked a document link before client navigation to `/shared` finished, which matched two links (strict-mode violation). This was a test bug, not an app bug. | Wait for the URL and heading, and use exact name matching. |
| Mobile UI (from screenshots) | The Share button is icon-only on phones and **had no accessible name**, which the screenshot script exposed when it couldn't find it by role. The large preview cards pushed the list off-screen on phones. Table previews repeated the title. | Added an `aria-label`, hid the cards below the `sm` breakpoint, skipped preview lines that equal the title. |

## AI-generated suggestions that were rejected

- **Prisma** (suggested in the brief). Rejected in favor of Drizzle, because Drizzle runs the same migrations on PGlite, which made zero-install local dev and real-Postgres tests possible. Without it, tests would have needed mocks or a SQLite dialect.
- **Keeping `cacheComponents` / `partialPrefetching` on** (the template default). Rejected: every route is per-user, and the flag would have forced `use cache: private` and Suspense around every session read for little benefit.
- **Converting Markdown through HTML** (`marked` → HTML → Tiptap `generateJSON`). Rejected: it needs a DOM on the server and adds a sanitization step. A direct token-to-JSON mapper is smaller, testable, and safe by construction.
- **Storing editor content as HTML.** Rejected in favor of validated JSON (no stored-HTML XSS surface, lossless).
- **Real-time collaboration and version history.** Deliberately not started (P2), so the P0/P1 work could be finished and verified.

## How correctness was verified

Everything below was actually executed. The results are from the final run.

| Check | Command | Result |
| --- | --- | --- |
| Type check | `npm run typecheck` | Pass, 0 errors |
| Lint | `npm run lint` | Pass, 0 problems |
| Unit and integration tests | `npm test` | **27 / 27 passed** (2 files) |
| Production build | `npm run build` | Pass. Routes `/`, `/mine`, `/shared`, `/documents/[id]`, `/login` are dynamic |
| End-to-end tests | `npm run test:e2e` | **6 / 6 passed** (Chromium) |
| Seed idempotency | `npm run db:seed` twice | 1st: 3 users and 2 docs created. 2nd: 0 docs created |
| **Production Postgres driver path** | see below | migrate ✓, seed ✓, re-seed ✓, **6 / 6 E2E passed** |

**About the Postgres path.** There's no Postgres server in this environment, and local dev and tests use PGlite. To exercise the production code path (the `postgres` driver, the Postgres migrator, `prepare: false`, pooling), the assistant temporarily ran `@electric-sql/pglite-socket` (installed with `--no-save`). It exposes a database over the real **Postgres wire protocol**. The app was then pointed at it with `DATABASE_URL=postgresql://…`, migrated, seeded twice, served with `next start`, and the full E2E suite was run against it. The server on the other end was still PGlite, not a managed Postgres like Supabase, so hosted-provider specifics (TLS, the pooler) weren't tested.

**Not verified:** an actual deployment (no credentials were available), and behavior under many concurrent users.

## How UX quality was evaluated

- **Screenshots.** A Playwright script captured the login, dashboard, *Shared with me*, editor and share dialog at **1440×900** and **390×844**. The assistant inspected the images and fixed what it saw: the missing accessible name, oversized mobile cards, and duplicate preview text.
- **Accessibility was checked through the E2E tests.** They locate elements by **role and accessible name** (e.g. `button "Share with Sarah Chen"`, `combobox "Permission for Sarah Chen"`, `textbox "Document title"`), so missing labels fail the tests. Toolbar buttons expose `aria-pressed`, save status is `role="status" aria-live="polite"`, and errors use `role="alert"`.
- **Workflow review against the brief.** Every button does something real. There are empty, loading and error states for each view. Destructive actions are confirmed, and every mutation shows a success or failure toast.
- **Not done:** a review by a human designer, testing on real mobile devices, or screen-reader testing. These are recommended before a real launch.

## How automated testing was used

- **Business-logic tests came first,** using the real schema and migrations on an in-memory Postgres. Access control is tested by calling the service directly *as an unauthorized user*, which proves enforcement doesn't depend on the UI.
- **E2E tests cover the critical journeys:**
  - create → format → autosave → **reload** → verify the DOM (`h1`, `strong`, `u`, `ul/li`, `ol/li`)
  - share → recipient sees it under *Shared with me* and edits it → a third user is blocked at the direct URL
  - Markdown import → edit → reload
  - an unsupported file type is rejected
  - view-only access gives a read-only editor
- **Tests caught two real bugs** before any manual testing: the jsonb key-order bug (unit) and the null-prototype `attrs` serialization bug (E2E). Both are described above.
