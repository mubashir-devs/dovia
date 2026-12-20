/**
 * Document business logic. Every function takes the acting user's id and enforces
 * ownership / sharing rules itself — the UI never decides who may read or write.
 *
 * Pure server code with no Next.js imports so it can be unit-tested against an
 * in-memory PostgreSQL (PGlite).
 */
import { and, asc, desc, eq, ilike, isNotNull, ne, or, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import {
  documents,
  documentShares,
  users,
  SHARE_PERMISSIONS,
  type SharePermission,
} from "@/db/schema";
import {
  emptyDoc,
  extractText,
  titleSchema,
  validateContent,
  type DocContent,
} from "./content";

export type Role = "owner" | SharePermission;

export class DocumentError extends Error {
  constructor(
    public code: "NOT_FOUND" | "FORBIDDEN" | "INVALID",
    message: string,
  ) {
    super(message);
    this.name = "DocumentError";
  }
}

export const DEFAULT_TITLE = "Untitled document";

export interface DocumentSummary {
  id: string;
  title: string;
  preview: string;
  ownerId: string;
  ownerName: string;
  role: Role;
  sharedCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface DocumentDetail {
  id: string;
  title: string;
  content: DocContent;
  ownerId: string;
  ownerName: string;
  role: Role;
  lastEditedByName: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type DocumentView = "all" | "mine" | "shared";

function escapeLike(s: string) {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export async function listUsers(db: Db) {
  return db
    .select({ id: users.id, name: users.name, email: users.email })
    .from(users)
    .orderBy(asc(users.name));
}

export async function getUser(db: Db, id: string) {
  const [user] = await db
    .select({ id: users.id, name: users.name, email: users.email })
    .from(users)
    .where(eq(users.id, id))
    .limit(1);
  return user ?? null;
}

/** Documents the user owns or that were shared with them, most recently edited first. */
export async function listDocuments(
  db: Db,
  userId: string,
  opts: { view?: DocumentView; query?: string; limit?: number } = {},
): Promise<DocumentSummary[]> {
  const view = opts.view ?? "all";
  const query = opts.query?.trim();

  const access =
    view === "mine"
      ? eq(documents.ownerId, userId)
      : view === "shared"
        ? and(ne(documents.ownerId, userId), isNotNull(documentShares.id))
        : or(eq(documents.ownerId, userId), isNotNull(documentShares.id));

  const search = query
    ? or(
        ilike(documents.title, `%${escapeLike(query)}%`),
        ilike(documents.plainText, `%${escapeLike(query)}%`),
      )
    : undefined;

  const rows = await db
    .select({
      id: documents.id,
      title: documents.title,
      preview: sql<string>`left(${documents.plainText}, 180)`,
      ownerId: documents.ownerId,
      ownerName: users.name,
      permission: documentShares.permission,
      sharedCount: sql<number>`(select count(*) from ${documentShares} s where s.document_id = ${documents.id})::int`,
      createdAt: documents.createdAt,
      updatedAt: documents.updatedAt,
    })
    .from(documents)
    .innerJoin(users, eq(users.id, documents.ownerId))
    .leftJoin(
      documentShares,
      and(eq(documentShares.documentId, documents.id), eq(documentShares.userId, userId)),
    )
    .where(and(access, search))
    .orderBy(desc(documents.updatedAt))
    .limit(opts.limit ?? 200);

  return rows.map(({ permission, ...r }) => ({
    ...r,
    sharedCount: Number(r.sharedCount),
    role: r.ownerId === userId ? "owner" : (permission ?? "view"),
  }));
}

/** Resolves the user's role on a document, or throws NOT_FOUND / FORBIDDEN. */
async function resolveAccess(db: Db, documentId: string, userId: string) {
  if (!isUuid(documentId)) throw new DocumentError("NOT_FOUND", "Document not found");
  const [row] = await db
    .select({
      ownerId: documents.ownerId,
      permission: documentShares.permission,
    })
    .from(documents)
    .leftJoin(
      documentShares,
      and(eq(documentShares.documentId, documents.id), eq(documentShares.userId, userId)),
    )
    .where(eq(documents.id, documentId))
    .limit(1);
  if (!row) throw new DocumentError("NOT_FOUND", "Document not found");
  if (row.ownerId === userId) return "owner" as Role;
  if (row.permission) return row.permission as Role;
  throw new DocumentError("FORBIDDEN", "You don't have access to this document");
}

export async function getDocument(db: Db, documentId: string, userId: string): Promise<DocumentDetail> {
  const role = await resolveAccess(db, documentId, userId);
  const editor = sql<string | null>`(select name from ${users} u where u.id = ${documents.lastEditedById})`;
  const [doc] = await db
    .select({
      id: documents.id,
      title: documents.title,
      content: documents.content,
      ownerId: documents.ownerId,
      ownerName: users.name,
      lastEditedByName: editor,
      createdAt: documents.createdAt,
      updatedAt: documents.updatedAt,
    })
    .from(documents)
    .innerJoin(users, eq(users.id, documents.ownerId))
    .where(eq(documents.id, documentId))
    .limit(1);
  if (!doc) throw new DocumentError("NOT_FOUND", "Document not found");
  return { ...doc, role };
}

function parseTitle(title: string | undefined): string {
  if (title === undefined) return DEFAULT_TITLE;
  const parsed = titleSchema.safeParse(title);
  if (!parsed.success) throw new DocumentError("INVALID", parsed.error.issues[0].message);
  return parsed.data;
}

function parseContent(content: unknown): DocContent {
  const result = validateContent(content);
  if (!result.ok) throw new DocumentError("INVALID", result.error);
  return result.content;
}

export async function createDocument(
  db: Db,
  userId: string,
  input: { title?: string; content?: unknown } = {},
) {
  const title = parseTitle(input.title);
  const content = input.content === undefined ? emptyDoc() : parseContent(input.content);
  const [doc] = await db
    .insert(documents)
    .values({
      title,
      content,
      plainText: extractText(content),
      ownerId: userId,
      lastEditedById: userId,
    })
    .returning({ id: documents.id, title: documents.title, updatedAt: documents.updatedAt });
  return doc;
}

/**
 * Updates title and/or content. Owners and editors only.
 * Skips the write entirely when nothing actually changed.
 */
export async function updateDocument(
  db: Db,
  documentId: string,
  userId: string,
  input: { title?: string; content?: unknown },
): Promise<{ updatedAt: Date; changed: boolean }> {
  const role = await resolveAccess(db, documentId, userId);
  if (role === "view") throw new DocumentError("FORBIDDEN", "You have view-only access to this document");

  const patch: Partial<typeof documents.$inferInsert> = {};
  if (input.title !== undefined) patch.title = parseTitle(input.title);
  if (input.content !== undefined) {
    const content = parseContent(input.content);
    patch.content = content;
    patch.plainText = extractText(content);
  }

  const [current] = await db
    .select({ title: documents.title, content: documents.content, updatedAt: documents.updatedAt })
    .from(documents)
    .where(eq(documents.id, documentId))
    .limit(1);

  const titleChanged = patch.title !== undefined && patch.title !== current.title;
  const contentChanged =
    patch.content !== undefined && canonicalJson(patch.content) !== canonicalJson(current.content);
  if (!titleChanged && !contentChanged) return { updatedAt: current.updatedAt, changed: false };

  const [row] = await db
    .update(documents)
    .set({
      ...(titleChanged ? { title: patch.title } : {}),
      ...(contentChanged ? { content: patch.content, plainText: patch.plainText } : {}),
      lastEditedById: userId,
      updatedAt: sql`now()`,
    })
    .where(eq(documents.id, documentId))
    .returning({ updatedAt: documents.updatedAt });
  return { updatedAt: row.updatedAt, changed: true };
}

export async function deleteDocument(db: Db, documentId: string, userId: string) {
  const role = await resolveAccess(db, documentId, userId);
  if (role !== "owner") throw new DocumentError("FORBIDDEN", "Only the owner can delete this document");
  await db.delete(documents).where(eq(documents.id, documentId));
}

export interface ShareEntry {
  userId: string;
  name: string;
  email: string;
  permission: SharePermission;
  createdAt: Date;
}

/** Collaborators on a document. Visible to anyone who can open it. */
export async function listShares(db: Db, documentId: string, userId: string): Promise<ShareEntry[]> {
  await resolveAccess(db, documentId, userId);
  return db
    .select({
      userId: documentShares.userId,
      name: users.name,
      email: users.email,
      permission: documentShares.permission,
      createdAt: documentShares.createdAt,
    })
    .from(documentShares)
    .innerJoin(users, eq(users.id, documentShares.userId))
    .where(eq(documentShares.documentId, documentId))
    .orderBy(asc(documentShares.createdAt));
}

/** Grants (or changes) another user's access. Owner only. */
export async function shareDocument(
  db: Db,
  documentId: string,
  ownerId: string,
  targetUserId: string,
  permission: SharePermission = "edit",
) {
  const role = await resolveAccess(db, documentId, ownerId);
  if (role !== "owner") throw new DocumentError("FORBIDDEN", "Only the owner can share this document");
  if (!SHARE_PERMISSIONS.includes(permission)) throw new DocumentError("INVALID", "Invalid permission");
  if (targetUserId === ownerId) throw new DocumentError("INVALID", "You already own this document");
  if (!isUuid(targetUserId) || !(await getUser(db, targetUserId))) {
    throw new DocumentError("INVALID", "That user doesn't exist");
  }
  await db
    .insert(documentShares)
    .values({ documentId, userId: targetUserId, permission })
    .onConflictDoUpdate({
      target: [documentShares.documentId, documentShares.userId],
      set: { permission },
    });
}

/** Removes another user's access. Owner only. */
export async function revokeShare(db: Db, documentId: string, ownerId: string, targetUserId: string) {
  const role = await resolveAccess(db, documentId, ownerId);
  if (role !== "owner") throw new DocumentError("FORBIDDEN", "Only the owner can change sharing");
  if (!isUuid(targetUserId)) throw new DocumentError("INVALID", "That user doesn't exist");
  await db
    .delete(documentShares)
    .where(and(eq(documentShares.documentId, documentId), eq(documentShares.userId, targetUserId)));
}

/** JSON.stringify with sorted keys — jsonb does not preserve key order. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : v,
  );
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(s: string) {
  return UUID_RE.test(s);
}
