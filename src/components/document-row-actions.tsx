"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ExternalLink, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { RenameDialog } from "@/components/rename-dialog";
import { DeleteDialog } from "@/components/delete-dialog";
import { deleteDocumentAction, renameDocumentAction } from "@/app/actions";
import type { Role } from "@/lib/documents/service";

export function DocumentRowActions({ id, title, role }: { id: string; title: string; role: Role }) {
  const router = useRouter();
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${title}`} />}>
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem onClick={() => router.push(`/documents/${id}`)} className="gap-2">
            <ExternalLink className="size-4" /> Open
          </DropdownMenuItem>
          {role !== "view" && (
            <DropdownMenuItem onClick={() => setRenaming(true)} className="gap-2">
              <Pencil className="size-4" /> Rename
            </DropdownMenuItem>
          )}
          {role === "owner" && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => setDeleting(true)} className="gap-2">
                <Trash2 className="size-4" /> Delete
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <RenameDialog
        open={renaming}
        onOpenChange={setRenaming}
        initialTitle={title}
        onSubmit={async (t) => {
          const res = await renameDocumentAction(id, t);
          if (!res.ok) return res.error;
          toast.success("Document renamed");
          router.refresh();
          return null;
        }}
      />
      <DeleteDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={title}
        onConfirm={async () => {
          const res = await deleteDocumentAction(id);
          if (!res.ok) {
            toast.error(res.error);
            return false;
          }
          toast.success(`Deleted “${title}”`);
          router.refresh();
          return true;
        }}
      />
    </>
  );
}
