import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { getDb } from "@/db";
import { requireUser } from "@/lib/auth";
import { DocumentError, getDocument, listShares, listUsers } from "@/lib/documents/service";
import { DocumentEditor } from "@/components/editor/document-editor";
import { UserMenu } from "@/components/user-menu";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Document" };

export default async function DocumentPage({ params }: PageProps<"/documents/[id]">) {
  const { id } = await params;
  const user = await requireUser();
  const db = await getDb();

  let doc;
  try {
    // Server-side authorization: throws unless the user owns the doc or it was shared with them.
    doc = await getDocument(db, id, user.id);
  } catch (err) {
    if (err instanceof DocumentError && err.code === "NOT_FOUND") notFound();
    if (err instanceof DocumentError && err.code === "FORBIDDEN") {
      const users = await listUsers(db);
      return <AccessDenied user={user} users={users} />;
    }
    throw err;
  }

  const [users, shares] = await Promise.all([listUsers(db), listShares(db, id, user.id)]);

  return (
    <DocumentEditor
      key={doc.id}
      doc={{ ...doc, updatedAt: doc.updatedAt.toISOString() }}
      currentUser={user}
      users={users}
      shares={shares}
    />
  );
}

function AccessDenied({ user, users }: { user: { id: string; name: string; email: string }; users: { id: string; name: string; email: string }[] }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Lock className="size-5" />
      </span>
      <h1 className="mt-4 text-lg font-semibold">You don’t have access to this document</h1>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        You’re signed in as {user.name}. Ask the owner to share it with you, or switch to a different demo account.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          Back to documents
        </Link>
        <div className="rounded-lg border border-border">
          <UserMenu user={user} users={users} variant="compact" />
        </div>
      </div>
    </main>
  );
}
