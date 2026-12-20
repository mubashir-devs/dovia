"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db";
import { clearSession, requireUser, setSession } from "@/lib/auth";
import {
  createDocument,
  deleteDocument,
  DocumentError,
  getUser,
  isUuid,
  listShares,
  revokeShare,
  shareDocument,
  updateDocument,
  type ShareEntry,
} from "@/lib/documents/service";
import { checkImportFile, convertImport, decodeText } from "@/lib/import/convert";
import { SHARE_PERMISSIONS } from "@/db/schema";

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (err) {
    if (err instanceof DocumentError) return { ok: false, error: err.message };
    // Let Next.js handle redirect()/notFound() control-flow errors.
    if (err && typeof err === "object" && "digest" in err) throw err;
    console.error(err);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

// ---------- Demo authentication ----------

export async function signInAction(userId: string) {
  if (!isUuid(userId) || !(await getUser(await getDb(), userId))) {
    return { ok: false, error: "Unknown demo user" } as const;
  }
  await setSession(userId);
  redirect("/");
}

export async function signOutAction() {
  await clearSession();
  redirect("/login");
}

// ---------- Documents ----------

export async function createDocumentAction() {
  const user = await requireUser();
  const doc = await createDocument(await getDb(), user.id);
  redirect(`/documents/${doc.id}`);
}

const saveSchema = z.object({
  title: z.string().optional(),
  content: z.unknown().optional(),
});

export async function saveDocumentAction(
  documentId: string,
  input: { title?: string; content?: unknown },
): Promise<ActionResult<{ updatedAt: string; changed: boolean }>> {
  const user = await requireUser();
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid request" };
  return run(async () => {
    const res = await updateDocument(await getDb(), documentId, user.id, parsed.data);
    return { updatedAt: res.updatedAt.toISOString(), changed: res.changed };
  });
}

export async function renameDocumentAction(documentId: string, title: string): Promise<ActionResult> {
  const user = await requireUser();
  const res = await run(async () => {
    await updateDocument(await getDb(), documentId, user.id, { title: String(title) });
    return undefined;
  });
  if (res.ok) revalidatePath("/");
  return res;
}

export async function deleteDocumentAction(documentId: string): Promise<ActionResult> {
  const user = await requireUser();
  const res = await run(async () => {
    await deleteDocument(await getDb(), documentId, user.id);
    return undefined;
  });
  if (res.ok) revalidatePath("/");
  return res;
}

export async function importDocumentAction(formData: FormData): Promise<ActionResult<{ id: string; title: string }>> {
  const user = await requireUser();
  const file = formData.get("file");
  if (!(file instanceof File)) return { ok: false, error: "Please choose a file to import." };

  // Validate again on the server — never trust the client-side check.
  const check = checkImportFile(file.name, file.size);
  if (!check.ok) return check;
  const decoded = decodeText(new Uint8Array(await file.arrayBuffer()));
  if (!decoded.ok) return decoded;

  return run(async () => {
    const content = convertImport(check.kind, decoded.text);
    const doc = await createDocument(await getDb(), user.id, { title: check.title, content });
    revalidatePath("/");
    return { id: doc.id, title: doc.title };
  });
}

// ---------- Sharing ----------

export async function getSharesAction(documentId: string): Promise<ActionResult<ShareEntry[]>> {
  const user = await requireUser();
  return run(async () => listShares(await getDb(), documentId, user.id));
}

const permissionSchema = z.enum(SHARE_PERMISSIONS);

export async function shareDocumentAction(
  documentId: string,
  targetUserId: string,
  permission: string,
): Promise<ActionResult<ShareEntry[]>> {
  const user = await requireUser();
  const perm = permissionSchema.safeParse(permission);
  if (!perm.success) return { ok: false, error: "Invalid permission" };
  return run(async () => {
    const db = await getDb();
    await shareDocument(db, documentId, user.id, String(targetUserId), perm.data);
    revalidatePath("/");
    return listShares(db, documentId, user.id);
  });
}

export async function revokeShareAction(documentId: string, targetUserId: string): Promise<ActionResult<ShareEntry[]>> {
  const user = await requireUser();
  return run(async () => {
    const db = await getDb();
    await revokeShare(db, documentId, user.id, String(targetUserId));
    revalidatePath("/");
    return listShares(db, documentId, user.id);
  });
}
