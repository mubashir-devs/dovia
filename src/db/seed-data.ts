import { eq } from "drizzle-orm";
import type { Db } from "./client";
import { documents, users } from "./schema";
import { createDocument, shareDocument } from "@/lib/documents/service";
import { markdownToDoc } from "@/lib/import/convert";

export const DEMO_USERS = [
  { name: "Alex Morgan", email: "alex@example.com" },
  { name: "Sarah Chen", email: "sarah@example.com" },
  { name: "Jordan Lee", email: "jordan@example.com" },
] as const;

const WELCOME = `# Welcome to Dovia

Dovia is a lightweight collaborative document editor. This document was **shared with Sarah**, so you can try the sharing workflow right away.

## Try these things

1. Edit this text — changes **autosave** a moment after you stop typing.
2. Use the toolbar (or *Ctrl/⌘ + B, I, U*) to format text.
3. Click **Share** to give another demo user access.
4. Switch users from the account menu to see the document from their side.

## Formatting supported

- **Bold**, *italic* and underline
- Headings, bullet lists and numbered lists
- Quotes, code and links

> Tip: import a \`.txt\` or \`.md\` file from the dashboard to turn it into an editable document.
`;

const NOTES = `# Q3 planning notes

## Goals

- Ship the new onboarding flow
- Reduce time-to-first-document below *two minutes*

## Open questions

1. Who owns the import pipeline?
2. Do we need offline support for launch?
`;

/** Idempotent: safe to run repeatedly against the same database. */
export async function seed(db: Db) {
  await db.insert(users).values([...DEMO_USERS]).onConflictDoNothing({ target: users.email });
  const all = await db.select().from(users);
  const byEmail = Object.fromEntries(all.map((u) => [u.email, u]));
  const alex = byEmail["alex@example.com"];
  const sarah = byEmail["sarah@example.com"];

  const existing = await db.select({ id: documents.id }).from(documents).where(eq(documents.ownerId, alex.id)).limit(1);
  let createdDocs = 0;
  if (existing.length === 0) {
    const welcome = await createDocument(db, alex.id, { title: "Welcome to Dovia", content: markdownToDoc(WELCOME) });
    await shareDocument(db, welcome.id, alex.id, sarah.id, "edit");
    await createDocument(db, sarah.id, { title: "Q3 planning notes", content: markdownToDoc(NOTES) });
    createdDocs = 2;
  }
  return { users: all.length, createdDocs };
}
