"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTitle: string;
  onSubmit: (title: string) => Promise<string | null>;
};

export function RenameDialog({ open, onOpenChange, initialTitle, onSubmit }: Props) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="sm:max-w-md">
        {/* Remounts on every open, so the form always starts from the current title. */}
        {open && (
          <RenameForm initialTitle={initialTitle} busy={busy} setBusy={setBusy} onSubmit={onSubmit} onClose={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function RenameForm({
  initialTitle,
  busy,
  setBusy,
  onSubmit,
  onClose,
}: {
  initialTitle: string;
  busy: boolean;
  setBusy: (b: boolean) => void;
  onSubmit: Props["onSubmit"];
  onClose: () => void;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const t = title.trim();
        if (!t) return setError("Title can't be empty");
        if (t.length > 200) return setError("Title must be 200 characters or fewer");
        setBusy(true);
        const err = await onSubmit(t);
        setBusy(false);
        if (err) setError(err);
        else onClose();
      }}
      className="grid gap-4"
    >
      <DialogHeader>
        <DialogTitle>Rename document</DialogTitle>
      </DialogHeader>
      <div className="grid gap-2">
        <Label htmlFor="rename-title">Title</Label>
        <Input
          id="rename-title"
          value={title}
          autoFocus
          maxLength={200}
          onChange={(e) => setTitle(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? "rename-error" : undefined}
        />
        {error && (
          <p id="rename-error" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="animate-spin" />} Save
        </Button>
      </DialogFooter>
    </form>
  );
}
