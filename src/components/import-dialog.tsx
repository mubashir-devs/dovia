"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileText, FileUp, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { importDocumentAction } from "@/app/actions";
import { checkImportFile } from "@/lib/import/convert";
import { cn } from "@/lib/utils";

export function ImportDialog({ triggerClassName }: { triggerClassName?: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File | undefined) {
    if (!file || busy) return;
    setError(null);
    const check = checkImportFile(file.name, file.size);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    setBusy(true);
    const form = new FormData();
    form.set("file", file);
    try {
      const res = await importDocumentAction(form);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      toast.success(`Imported “${res.data.title}”`, { description: "You can edit it right away." });
      setOpen(false);
      router.push(`/documents/${res.data.id}`);
    } catch {
      setError("Upload failed. Check your connection and try again.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (busy) return;
        setOpen(o);
        if (!o) setError(null);
      }}
    >
      <DialogTrigger render={<Button variant="outline" size="lg" className={cn("gap-2", triggerClassName)} />}>
        <FileUp /> Import file
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Import a file</DialogTitle>
          <DialogDescription>
            Create a new editable document from a text or Markdown file. Markdown headings, lists, bold and italic are
            preserved.
          </DialogDescription>
        </DialogHeader>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFile(e.dataTransfer.files[0]);
          }}
          disabled={busy}
          className={cn(
            "flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-6 py-9 text-center outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
            dragging ? "border-brand bg-brand-soft" : "border-border bg-muted/40 hover:bg-muted/70",
          )}
        >
          {busy ? (
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          ) : (
            <Upload className="size-6 text-muted-foreground" />
          )}
          <span className="text-sm font-medium">{busy ? "Importing…" : "Choose a file or drag it here"}</span>
          <span className="text-xs text-muted-foreground">Supported: .txt, .md · Max 1 MB</span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".txt,.md,.markdown,text/plain,text/markdown"
          className="sr-only"
          aria-label="Choose a .txt or .md file to import"
          onChange={(e) => handleFile(e.target.files?.[0])}
          data-testid="import-input"
        />
        {error && (
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex items-start gap-2 text-xs text-muted-foreground">
          <FileText className="mt-0.5 size-3.5 shrink-0" />
          <span>The file name becomes the document title. Your original file isn’t modified or stored.</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
