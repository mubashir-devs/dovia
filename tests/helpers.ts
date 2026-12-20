import { migrate } from "drizzle-orm/pglite/migrator";
import { createDb } from "@/db/client";
import { users } from "@/db/schema";

/** Fresh in-memory PostgreSQL with the real migrations applied, plus three users. */
export async function setupDb() {
  const handle = await createDb("pglite:memory");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await migrate(handle.db as any, { migrationsFolder: "./drizzle" });
  const [alex, sarah, jordan] = await handle.db
    .insert(users)
    .values([
      { name: "Alex", email: "alex@test.dev" },
      { name: "Sarah", email: "sarah@test.dev" },
      { name: "Jordan", email: "jordan@test.dev" },
    ])
    .returning();
  return { ...handle, alex, sarah, jordan };
}

export const richDoc = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Plan" }] },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "Bold", marks: [{ type: "bold" }] },
        { type: "text", text: " and " },
        { type: "text", text: "underlined", marks: [{ type: "underline" }, { type: "italic" }] },
      ],
    },
    {
      type: "bulletList",
      content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "item" }] }] }],
    },
  ],
};
