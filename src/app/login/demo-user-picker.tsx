"use client";

import { useState, useTransition } from "react";
import { ChevronRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { UserAvatar } from "@/components/user-avatar";
import { signInAction } from "@/app/actions";

export function DemoUserPicker({ users }: { users: { id: string; name: string; email: string }[] }) {
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  return (
    <ul className="flex flex-col gap-1">
      {users.map((u) => (
        <li key={u.id}>
          <button
            type="button"
            disabled={pendingId !== null}
            onClick={() => {
              setPendingId(u.id);
              startTransition(async () => {
                const res = await signInAction(u.id);
                if (res && !res.ok) {
                  toast.error(res.error);
                  setPendingId(null);
                }
              });
            }}
            className="group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
          >
            <UserAvatar name={u.name} email={u.email} size="lg" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">Continue as {u.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{u.email}</span>
            </span>
            {pendingId === u.id ? (
              <Loader2 className="size-4 animate-spin text-muted-foreground" />
            ) : (
              <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}
