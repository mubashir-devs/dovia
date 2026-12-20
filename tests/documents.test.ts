import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import { migrate } from "drizzle-orm/pglite/migrator";
import {
  createDocument,
  deleteDocument,
  DocumentError,
  getDocument,
  listDocuments,
  listShares,
  revokeShare,
  shareDocument,
  updateDocument,
} from "@/lib/documents/service";
import { setupDb, richDoc } from "./helpers";
import { seed } from "@/db/seed-data";
import { users } from "@/db/schema";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

let ctx: Awaited<ReturnType<typeof setupDb>>;
beforeAll(async () => {
  ctx = await setupDb();
});
afterAll(async () => {
  await ctx.close();
});

async function expectCode(p: Promise<unknown>, code: DocumentError["code"]) {
  await expect(p).rejects.toBeInstanceOf(DocumentError);
  await expect(p).rejects.toMatchObject({ code });
}

describe("creating documents", () => {
  it("creates an empty untitled document owned by the creator", async () => {
    const doc = await createDocument(ctx.db, ctx.alex.id);
    const full = await getDocument(ctx.db, doc.id, ctx.alex.id);
    expect(full.title).toBe("Untitled document");
    expect(full.ownerId).toBe(ctx.alex.id);
    expect(full.role).toBe("owner");
    expect(full.content).toEqual({ type: "doc", content: [{ type: "paragraph" }] });
  });

  it("validates titles and content", async () => {
    await expectCode(createDocument(ctx.db, ctx.alex.id, { title: "   " }), "INVALID");
    await expectCode(createDocument(ctx.db, ctx.alex.id, { title: "x".repeat(201) }), "INVALID");
    await expectCode(createDocument(ctx.db, ctx.alex.id, { content: { type: "doc", content: [{ type: "script" }] } }), "INVALID");
    await expectCode(createDocument(ctx.db, ctx.alex.id, { content: "<p>html</p>" }), "INVALID");
  });
});

describe("updating documents", () => {
  it("persists rich-text content and formatting exactly", async () => {
    const doc = await createDocument(ctx.db, ctx.alex.id, { title: "Rich" });
    const res = await updateDocument(ctx.db, doc.id, ctx.alex.id, { content: richDoc });
    expect(res.changed).toBe(true);
    const reloaded = await getDocument(ctx.db, doc.id, ctx.alex.id);
    expect(reloaded.content).toEqual(richDoc);
    expect(reloaded.updatedAt.getTime()).toBeGreaterThanOrEqual(doc.updatedAt.getTime());
  });

  it("renames documents and trims whitespace", async () => {
    const doc = await createDocument(ctx.db, ctx.alex.id);
    await updateDocument(ctx.db, doc.id, ctx.alex.id, { title: "  Roadmap 2027 " });
    expect((await getDocument(ctx.db, doc.id, ctx.alex.id)).title).toBe("Roadmap 2027");
  });

  it("skips the write when nothing changed", async () => {
    const doc = await createDocument(ctx.db, ctx.alex.id, { title: "Same", content: richDoc });
    const res = await updateDocument(ctx.db, doc.id, ctx.alex.id, { title: "Same", content: richDoc });
    expect(res.changed).toBe(false);
  });

  it("makes content searchable via its plain text", async () => {
    const doc = await createDocument(ctx.db, ctx.alex.id, { title: "Searchable" });
    await updateDocument(ctx.db, doc.id, ctx.alex.id, {
      content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "zebra crossing" }] }] },
    });
    const hits = await listDocuments(ctx.db, ctx.alex.id, { query: "ZEBRA" });
    expect(hits.map((d) => d.id)).toEqual([doc.id]);
    expect(hits[0].preview).toContain("zebra crossing");
    // LIKE wildcards in the query are treated literally
    expect(await listDocuments(ctx.db, ctx.alex.id, { query: "%" })).toEqual([]);
  });
});

describe("persistence", () => {
  it("keeps documents, content and shares across a database restart", async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "dovia-test-"));
    try {
      let h = await createDb(`pglite:${dir}`);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await migrate(h.db as any, { migrationsFolder: "./drizzle" });
      const [a, b] = await h.db
        .insert(users)
        .values([{ name: "A", email: "a@x.dev" }, { name: "B", email: "b@x.dev" }])
        .returning();
      const doc = await createDocument(h.db, a.id, { title: "Durable", content: richDoc });
      await shareDocument(h.db, doc.id, a.id, b.id, "edit");
      await h.close();

      h = await createDb(`pglite:${dir}`);
      const reopened = await getDocument(h.db, doc.id, b.id);
      expect(reopened.title).toBe("Durable");
      expect(reopened.content).toEqual(richDoc);
      expect(reopened.role).toBe("edit");
      await h.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("sharing and access control", () => {
  it("lets the owner share; recipient sees it under Shared with me and can edit", async () => {
    const doc = await createDocument(ctx.db, ctx.alex.id, { title: "Shared plan" });
    await shareDocument(ctx.db, doc.id, ctx.alex.id, ctx.sarah.id, "edit");

    const shared = await listDocuments(ctx.db, ctx.sarah.id, { view: "shared" });
    expect(shared.find((d) => d.id === doc.id)).toMatchObject({ role: "edit", ownerName: "Alex" });
    const mine = await listDocuments(ctx.db, ctx.sarah.id, { view: "mine" });
    expect(mine.find((d) => d.id === doc.id)).toBeUndefined();

    await updateDocument(ctx.db, doc.id, ctx.sarah.id, { content: richDoc });
    const reloaded = await getDocument(ctx.db, doc.id, ctx.alex.id);
    expect(reloaded.content).toEqual(richDoc);
    expect(reloaded.lastEditedByName).toBe("Sarah");

    const shares = await listShares(ctx.db, doc.id, ctx.alex.id);
    expect(shares).toHaveLength(1);
    expect(shares[0]).toMatchObject({ userId: ctx.sarah.id, permission: "edit" });
    const owned = await listDocuments(ctx.db, ctx.alex.id, { view: "mine" });
    expect(owned.find((d) => d.id === doc.id)?.sharedCount).toBe(1);
  });

  it("blocks users without access from reading, editing, deleting or sharing", async () => {
    const doc = await createDocument(ctx.db, ctx.alex.id, { title: "Private" });
    await expectCode(getDocument(ctx.db, doc.id, ctx.jordan.id), "FORBIDDEN");
    await expectCode(updateDocument(ctx.db, doc.id, ctx.jordan.id, { title: "hacked" }), "FORBIDDEN");
    await expectCode(deleteDocument(ctx.db, doc.id, ctx.jordan.id), "FORBIDDEN");
    await expectCode(shareDocument(ctx.db, doc.id, ctx.jordan.id, ctx.jordan.id), "FORBIDDEN");
    await expectCode(listShares(ctx.db, doc.id, ctx.jordan.id), "FORBIDDEN");
    expect((await listDocuments(ctx.db, ctx.jordan.id)).find((d) => d.id === doc.id)).toBeUndefined();
    expect((await getDocument(ctx.db, doc.id, ctx.alex.id)).title).toBe("Private");
  });

  it("prevents non-owners (even editors) from sharing or deleting", async () => {
    const doc = await createDocument(ctx.db, ctx.alex.id);
    await shareDocument(ctx.db, doc.id, ctx.alex.id, ctx.sarah.id, "edit");
    await expectCode(shareDocument(ctx.db, doc.id, ctx.sarah.id, ctx.jordan.id), "FORBIDDEN");
    await expectCode(revokeShare(ctx.db, doc.id, ctx.sarah.id, ctx.sarah.id), "FORBIDDEN");
    await expectCode(deleteDocument(ctx.db, doc.id, ctx.sarah.id), "FORBIDDEN");
  });

  it("enforces view-only permission on the server", async () => {
    const doc = await createDocument(ctx.db, ctx.alex.id);
    await shareDocument(ctx.db, doc.id, ctx.alex.id, ctx.jordan.id, "view");
    expect((await getDocument(ctx.db, doc.id, ctx.jordan.id)).role).toBe("view");
    await expectCode(updateDocument(ctx.db, doc.id, ctx.jordan.id, { content: richDoc }), "FORBIDDEN");
  });

  it("updates permission on re-share and revokes access", async () => {
    const doc = await createDocument(ctx.db, ctx.alex.id);
    await shareDocument(ctx.db, doc.id, ctx.alex.id, ctx.sarah.id, "view");
    await shareDocument(ctx.db, doc.id, ctx.alex.id, ctx.sarah.id, "edit");
    expect(await listShares(ctx.db, doc.id, ctx.alex.id)).toHaveLength(1);
    expect((await getDocument(ctx.db, doc.id, ctx.sarah.id)).role).toBe("edit");

    await revokeShare(ctx.db, doc.id, ctx.alex.id, ctx.sarah.id);
    await expectCode(getDocument(ctx.db, doc.id, ctx.sarah.id), "FORBIDDEN");
  });

  it("rejects sharing with yourself or unknown users", async () => {
    const doc = await createDocument(ctx.db, ctx.alex.id);
    await expectCode(shareDocument(ctx.db, doc.id, ctx.alex.id, ctx.alex.id), "INVALID");
    await expectCode(shareDocument(ctx.db, doc.id, ctx.alex.id, "00000000-0000-4000-8000-000000000000"), "INVALID");
  });

  it("returns NOT_FOUND for missing or malformed ids", async () => {
    await expectCode(getDocument(ctx.db, "00000000-0000-4000-8000-000000000000", ctx.alex.id), "NOT_FOUND");
    await expectCode(getDocument(ctx.db, "not-a-uuid", ctx.alex.id), "NOT_FOUND");
  });

  it("deletes documents and their shares (owner only)", async () => {
    const doc = await createDocument(ctx.db, ctx.alex.id);
    await shareDocument(ctx.db, doc.id, ctx.alex.id, ctx.sarah.id);
    await deleteDocument(ctx.db, doc.id, ctx.alex.id);
    await expectCode(getDocument(ctx.db, doc.id, ctx.alex.id), "NOT_FOUND");
    expect((await listDocuments(ctx.db, ctx.sarah.id)).find((d) => d.id === doc.id)).toBeUndefined();
  });
});

describe("seed", () => {
  it("is idempotent", async () => {
    const h = await createDb("pglite:memory");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await migrate(h.db as any, { migrationsFolder: "./drizzle" });
    const first = await seed(h.db);
    const second = await seed(h.db);
    expect(first).toEqual({ users: 3, createdDocs: 2 });
    expect(second).toEqual({ users: 3, createdDocs: 0 });
    await h.close();
  });
});
