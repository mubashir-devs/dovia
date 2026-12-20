import Link from "next/link";
import { FileText, SearchX, Users } from "lucide-react";
import { getDb } from "@/db";
import { requireUser } from "@/lib/auth";
import { listDocuments, type DocumentSummary, type DocumentView } from "@/lib/documents/service";
import { formatFull, formatRelative } from "@/lib/format";
import { UserAvatar } from "@/components/user-avatar";
import { NewDocumentButton } from "@/components/new-document-button";
import { ImportDialog } from "@/components/import-dialog";
import { DocumentRowActions } from "@/components/document-row-actions";
import { Badge } from "@/components/ui/badge";

const HEADINGS: Record<DocumentView, { title: string; subtitle: string }> = {
  all: { title: "Recent documents", subtitle: "Everything you own or can access, most recently edited first." },
  mine: { title: "My documents", subtitle: "Documents you created or imported." },
  shared: { title: "Shared with me", subtitle: "Documents other people have given you access to." },
};

export async function DocumentBrowser({ view, query }: { view: DocumentView; query?: string }) {
  const user = await requireUser();
  const docs = await listDocuments(await getDb(), user.id, { view, query });
  const q = query?.trim();
  const showRecent = view === "all" && !q && docs.length > 0;
  const heading = HEADINGS[view];

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">{q ? `Results for “${q}”` : heading.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {q ? `${docs.length} ${docs.length === 1 ? "document" : "documents"} matching in ${heading.title.toLowerCase()}.` : heading.subtitle}
        </p>
      </div>

      {docs.length === 0 ? (
        <EmptyState view={view} query={q} />
      ) : (
        <>
          {showRecent && (
            <section aria-labelledby="recent-heading" className="mb-10 hidden sm:block">
              <h2 id="recent-heading" className="mb-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Recently edited
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {docs.slice(0, 4).map((d) => (
                  <RecentCard key={d.id} doc={d} userId={user.id} />
                ))}
              </div>
            </section>
          )}
          <section aria-label="Documents">
            {showRecent && (
              <h2 className="mb-3 hidden sm:block text-xs font-medium tracking-wide text-muted-foreground uppercase">All documents</h2>
            )}
            <DocumentTable docs={docs} userId={user.id} />
          </section>
        </>
      )}
    </div>
  );
}

/** First line of the document that isn't just a repeat of its title. */
function previewLine(doc: DocumentSummary) {
  return doc.preview
    .split("\n")
    .map((l) => l.trim())
    .find((l) => l && l !== doc.title.trim());
}

function OwnerLabel({ doc, userId }: { doc: DocumentSummary; userId: string }) {
  if (doc.ownerId === userId) return <span>You</span>;
  return <span className="truncate">{doc.ownerName}</span>;
}

function AccessBadge({ doc }: { doc: DocumentSummary }) {
  if (doc.role === "owner") {
    return doc.sharedCount > 0 ? (
      <Badge variant="secondary" className="gap-1 font-normal">
        <Users className="size-3" /> Shared · {doc.sharedCount}
      </Badge>
    ) : null;
  }
  return (
    <Badge variant="outline" className="font-normal text-muted-foreground">
      {doc.role === "edit" ? "Can edit" : "View only"}
    </Badge>
  );
}

function RecentCard({ doc, userId }: { doc: DocumentSummary; userId: string }) {
  return (
    <Link
      href={`/documents/${doc.id}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs outline-none transition-all hover:border-foreground/20 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <div className="h-32 border-b border-border bg-muted/40 px-4 pt-4">
        <div className="h-full overflow-hidden rounded-t-md bg-white px-3 pt-3 shadow-xs">
          <p className="line-clamp-5 text-[10.5px] leading-relaxed whitespace-pre-line text-muted-foreground">
            {doc.preview || "Empty document"}
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-1 p-3.5">
        <span className="truncate text-sm font-medium group-hover:text-brand">{doc.title}</span>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <FileText className="size-3.5 shrink-0 text-brand" />
          <span className="truncate">
            {formatRelative(doc.updatedAt)} · <OwnerLabel doc={doc} userId={userId} />
          </span>
        </span>
      </div>
    </Link>
  );
}

function DocumentTable({ docs, userId }: { docs: DocumentSummary[]; userId: string }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
      <div className="hidden grid-cols-[minmax(0,1fr)_180px_160px_44px] gap-4 border-b border-border px-4 py-2.5 text-xs font-medium text-muted-foreground sm:grid">
        <span>Name</span>
        <span>Owner</span>
        <span>Last modified</span>
        <span className="sr-only">Actions</span>
      </div>
      <ul className="divide-y divide-border">
        {docs.map((doc) => (
          <li
            key={doc.id}
            className="relative grid grid-cols-[minmax(0,1fr)_44px] items-center gap-x-4 px-4 py-3 transition-colors hover:bg-muted/50 sm:grid-cols-[minmax(0,1fr)_180px_160px_44px]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-brand-soft text-brand">
                <FileText className="size-4" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Link
                    href={`/documents/${doc.id}`}
                    className="truncate text-sm font-medium outline-none after:absolute after:inset-0 hover:underline focus-visible:underline"
                  >
                    {doc.title}
                  </Link>
                  <AccessBadge doc={doc} />
                </div>
                <p className="truncate text-xs text-muted-foreground sm:hidden">
                  {doc.ownerId === userId ? "You" : doc.ownerName} · {formatRelative(doc.updatedAt)}
                </p>
                {previewLine(doc) && (
                  <p className="hidden truncate text-xs text-muted-foreground sm:block">{previewLine(doc)}</p>
                )}
              </div>
            </div>
            <div className="hidden min-w-0 items-center gap-2 text-sm sm:flex">
              <UserAvatar name={doc.ownerName} size="sm" />
              <span className="truncate text-muted-foreground">
                <OwnerLabel doc={doc} userId={userId} />
              </span>
            </div>
            <time
              dateTime={doc.updatedAt.toISOString()}
              title={formatFull(doc.updatedAt)}
              className="hidden text-sm text-muted-foreground sm:block"
            >
              {formatRelative(doc.updatedAt)}
            </time>
            <div className="relative z-10 flex justify-end">
              <DocumentRowActions id={doc.id} title={doc.title} role={doc.role} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function EmptyState({ view, query }: { view: DocumentView; query?: string }) {
  if (query) {
    return (
      <EmptyCard icon={<SearchX className="size-5" />} title="No matching documents" body="Try a different word, or clear the search to see everything." />
    );
  }
  if (view === "shared") {
    return (
      <EmptyCard
        icon={<Users className="size-5" />}
        title="Nothing shared with you yet"
        body="When someone shares a document with you, it shows up here. Try switching demo users from the account menu."
      />
    );
  }
  return (
    <EmptyCard
      icon={<FileText className="size-5" />}
      title="No documents yet"
      body="Create a blank document or import a .txt or .md file to get started."
    >
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <NewDocumentButton label="Create a document" />
        <ImportDialog />
      </div>
    </EmptyCard>
  );
}

function EmptyCard({ icon, title, body, children }: { icon: React.ReactNode; title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-border bg-card/60 px-6 py-16 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">{icon}</span>
      <h2 className="mt-4 text-base font-medium">{title}</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{body}</p>
      {children}
    </div>
  );
}
