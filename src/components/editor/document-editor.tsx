"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Placeholder } from "@tiptap/extensions";
import { toast } from "sonner";
import { ArrowLeft, Eye } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { UserMenu } from "@/components/user-menu";
import { Badge } from "@/components/ui/badge";
import type { DocContent } from "@/lib/documents/content";
import type { Role, ShareEntry } from "@/lib/documents/service";
import { Toolbar } from "./toolbar";
import { ShareDialog } from "./share-dialog";
import { SaveIndicator } from "./save-indicator";
import { useAutosave } from "./use-autosave";

type U = { id: string; name: string; email: string };

export interface EditorDoc {
  id: string;
  title: string;
  content: DocContent;
  ownerId: string;
  ownerName: string;
  role: Role;
  lastEditedByName: string | null;
  updatedAt: string;
}

export function DocumentEditor({
  doc,
  currentUser,
  users,
  shares,
}: {
  doc: EditorDoc;
  currentUser: U;
  users: U[];
  shares: ShareEntry[];
}) {
  const canEdit = doc.role !== "view";
  const [title, setTitleInput] = useState(doc.title);
  const autosave = useAutosave(doc.id, { title: doc.title, content: doc.content, updatedAt: doc.updatedAt });
  const { markContentChanged, saveNow } = autosave;
  const lastErrorToast = useRef<string | null>(null);

  const editor = useEditor({
    immediatelyRender: false,
    editable: canEdit,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
      }),
      Placeholder.configure({ placeholder: canEdit ? "Start writing…" : "" }),
    ],
    content: doc.content,
    editorProps: {
      attributes: {
        class: "dovia-prose",
        "aria-label": "Document content",
        role: "textbox",
        "aria-multiline": "true",
      },
    },
    onUpdate: ({ editor }) => markContentChanged(() => editor.getJSON()),
  });

  // Surface save failures once per distinct error.
  useEffect(() => {
    if (autosave.status === "error" && autosave.error && lastErrorToast.current !== autosave.error) {
      lastErrorToast.current = autosave.error;
      toast.error("Changes not saved", { description: autosave.error });
    }
    if (autosave.status === "saved") lastErrorToast.current = null;
  }, [autosave.status, autosave.error]);

  // Ctrl/⌘+S saves immediately instead of opening the browser's save dialog.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (canEdit) saveNow();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canEdit, saveNow]);

  useEffect(() => {
    document.title = `${title.trim() || "Untitled document"} · Dovia`;
  }, [title]);

  const isOwner = doc.role === "owner";

  return (
    <div className="flex min-h-screen flex-col bg-muted/50">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
        <div className="flex items-center gap-2 px-3 pt-2 sm:gap-3 sm:px-4">
          <Link
            href="/"
            aria-label="Back to documents"
            className="group flex shrink-0 items-center gap-1 rounded-md p-1 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <ArrowLeft className="size-4 text-muted-foreground transition-transform group-hover:-translate-x-0.5" />
            <LogoMark className="size-7" />
          </Link>
          <div className="min-w-0 flex-1">
            <input
              value={title}
              readOnly={!canEdit}
              maxLength={200}
              aria-label="Document title"
              onChange={(e) => {
                setTitleInput(e.target.value);
                autosave.setTitle(e.target.value);
              }}
              onBlur={() => {
                if (!title.trim()) {
                  setTitleInput(autosave.savedTitle());
                  toast.info("A document needs a title — kept the previous one.");
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  editor?.commands.focus("start");
                }
              }}
              className="w-full max-w-xl truncate rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-[17px] font-medium outline-none hover:border-border focus:border-ring focus:ring-3 focus:ring-ring/30 read-only:hover:border-transparent"
            />
            <div className="flex min-w-0 items-center gap-2 px-1.5 pb-0.5">
              <span className="truncate text-xs text-muted-foreground">
                {isOwner ? "Owned by you" : `Owned by ${doc.ownerName}`}
                {doc.lastEditedByName && !isOwner ? ` · Last edit by ${doc.lastEditedByName}` : ""}
              </span>
              {!isOwner && (
                <Badge variant="outline" className="shrink-0 font-normal text-muted-foreground">
                  {doc.role === "edit" ? "Shared with you · Can edit" : "Shared with you · View only"}
                </Badge>
              )}
              <span className="hidden sm:inline text-border">|</span>
              <span className="hidden sm:inline">
                {canEdit && (
                  <SaveIndicator
                    status={autosave.status}
                    savedAt={autosave.savedAt}
                    error={autosave.error}
                    onRetry={() => autosave.saveNow()}
                  />
                )}
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ShareDialog
              documentId={doc.id}
              title={title.trim() || autosave.savedTitle()}
              owner={{ id: doc.ownerId, name: doc.ownerName }}
              currentUserId={currentUser.id}
              users={users}
              initialShares={shares}
            />
            <UserMenu user={currentUser} users={users} variant="compact" />
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 px-2 sm:px-3">
          {editor && <Toolbar editor={editor} disabled={!canEdit} />}
          {canEdit && (
            <div className="shrink-0 pr-1 sm:hidden">
              <SaveIndicator status={autosave.status} savedAt={autosave.savedAt} error={autosave.error} onRetry={() => autosave.saveNow()} />
            </div>
          )}
        </div>
      </header>

      {!canEdit && (
        <div className="flex items-center justify-center gap-2 border-b border-border bg-amber-50 px-4 py-2 text-sm text-amber-900">
          <Eye className="size-4" /> You have view-only access. Ask {doc.ownerName} for edit access to make changes.
        </div>
      )}

      <main className="flex-1 px-0 py-0 sm:px-4 sm:py-8">
        <article
          className="mx-auto min-h-[calc(100vh-10rem)] w-full max-w-[816px] bg-card px-6 py-10 sm:rounded-sm sm:border sm:border-border sm:px-16 sm:py-16 sm:shadow-sm"
          onClick={(e) => {
            // Clicking empty page space focuses the end of the document.
            if (e.target === e.currentTarget) editor?.commands.focus("end");
          }}
        >
          {editor ? (
            <EditorContent editor={editor} />
          ) : (
            <div className="space-y-3" aria-hidden>
              <div className="h-5 w-2/3 animate-pulse rounded bg-muted" />
              <div className="h-4 w-full animate-pulse rounded bg-muted" />
              <div className="h-4 w-5/6 animate-pulse rounded bg-muted" />
            </div>
          )}
        </article>
      </main>
    </div>
  );
}
