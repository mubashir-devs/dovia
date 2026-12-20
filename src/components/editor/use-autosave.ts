"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { saveDocumentAction } from "@/app/actions";

export type SaveStatus = "saved" | "unsaved" | "saving" | "error";

type Payload = { title?: string; content?: unknown };

export const AUTOSAVE_DELAY_MS = 900;

/**
 * Debounced autosave with a single in-flight request.
 * - Edits are coalesced; only the latest title/content is sent.
 * - Unchanged content (compared to the last successful save) is never sent.
 * - Failed payloads are kept and retried on the next edit or via `retry()`.
 */
export function useAutosave(documentId: string, initial: { title: string; content: unknown; updatedAt: string }) {
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState(initial.updatedAt);

  const lastSaved = useRef({ title: initial.title, content: JSON.stringify(initial.content) });
  const pending = useRef<Payload>({});
  const inFlight = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const getContent = useRef<(() => unknown) | null>(null);
  const contentDirty = useRef(false);
  // Indirection so flush can re-schedule itself without referencing its own binding.
  const flushRef = useRef<() => void>(() => {});
  const scheduleFlush = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => flushRef.current(), AUTOSAVE_DELAY_MS);
  };

  const flush = useCallback(async () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (inFlight.current) return;

    // Serialize editor content only at save time (cheap typing, one JSON pass per save).
    if (contentDirty.current && getContent.current) {
      contentDirty.current = false;
      const serialized = JSON.stringify(getContent.current());
      // Send a plain-JSON copy: ProseMirror builds attrs as null-prototype objects,
      // which React's Server Action serializer does not treat as plain data.
      if (serialized !== lastSaved.current.content) pending.current.content = JSON.parse(serialized);
      else delete pending.current.content;
    }
    if (pending.current.title !== undefined && pending.current.title === lastSaved.current.title) {
      delete pending.current.title;
    }

    const payload = pending.current;
    if (payload.title === undefined && payload.content === undefined) {
      setStatus("saved");
      setError(null);
      return;
    }

    pending.current = {};
    inFlight.current = true;
    setStatus("saving");
    let ok = false;
    try {
      const res = await saveDocumentAction(documentId, payload);
      if (res.ok) {
        ok = true;
        if (payload.title !== undefined) lastSaved.current.title = payload.title;
        if (payload.content !== undefined) lastSaved.current.content = JSON.stringify(payload.content);
        setSavedAt(res.data.updatedAt);
        setError(null);
      } else {
        setError(res.error);
      }
    } catch {
      setError("Couldn’t reach the server");
    } finally {
      inFlight.current = false;
    }

    if (!ok) {
      // Keep the failed changes unless newer ones superseded them.
      pending.current = { ...payload, ...pending.current };
      setStatus("error");
      return;
    }
    if (pending.current.title !== undefined || pending.current.content !== undefined || contentDirty.current) {
      setStatus("unsaved");
      scheduleFlush();
    } else {
      setStatus("saved");
    }
  }, [documentId]);

  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  const schedule = useCallback(() => {
    setStatus((s) => (s === "saving" ? s : "unsaved"));
    scheduleFlush();
  }, []);

  const markContentChanged = useCallback(
    (reader: () => unknown) => {
      getContent.current = reader;
      contentDirty.current = true;
      schedule();
    },
    [schedule],
  );

  const setTitle = useCallback(
    (title: string) => {
      const t = title.trim();
      if (!t) return; // empty titles are never saved; the input restores on blur
      pending.current.title = t;
      schedule();
    },
    [schedule],
  );

  // Warn before leaving with unsaved changes; flush when the tab is hidden.
  const hasUnsaved = status !== "saved";
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsaved) {
        e.preventDefault();
        flush();
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [hasUnsaved, flush]);

  return {
    status,
    error,
    savedAt,
    savedTitle: () => lastSaved.current.title,
    markContentChanged,
    setTitle,
    saveNow: flush,
  };
}
