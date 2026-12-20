"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Check, CloudUpload, Loader2 } from "lucide-react";
import { formatRelative, formatFull } from "@/lib/format";
import type { SaveStatus } from "./use-autosave";

export function SaveIndicator({
  status,
  savedAt,
  error,
  onRetry,
}: {
  status: SaveStatus;
  savedAt: string;
  error: string | null;
  onRetry: () => void;
}) {
  // Re-render periodically so "Saved 2 minutes ago" stays accurate.
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  return (
    <div role="status" aria-live="polite" className="flex items-center gap-1.5 text-xs text-muted-foreground" data-save-status={status}>
      {status === "saving" && (
        <>
          <Loader2 className="size-3.5 animate-spin" /> Saving…
        </>
      )}
      {status === "unsaved" && (
        <>
          <CloudUpload className="size-3.5" /> Unsaved changes
        </>
      )}
      {status === "saved" && (
        <span className="flex items-center gap-1.5" title={formatFull(savedAt)} suppressHydrationWarning>
          <Check className="size-3.5 text-emerald-600" /> Saved {formatRelative(savedAt) === "just now" ? "" : formatRelative(savedAt)}
        </span>
      )}
      {status === "error" && (
        <span className="flex items-center gap-1.5 text-destructive">
          <AlertCircle className="size-3.5" />
          <span className="max-w-48 truncate" title={error ?? undefined}>
            {error ?? "Couldn’t save"}
          </span>
          <button type="button" onClick={onRetry} className="font-medium underline underline-offset-2">
            Retry
          </button>
        </span>
      )}
    </div>
  );
}
