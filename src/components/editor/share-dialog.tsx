"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Check, Loader2, Lock, Share2, UserPlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { UserAvatar } from "@/components/user-avatar";
import { revokeShareAction, shareDocumentAction } from "@/app/actions";
import type { ShareEntry } from "@/lib/documents/service";

type U = { id: string; name: string; email: string };
type Permission = "edit" | "view";

function PermissionSelect({
  value,
  onChange,
  disabled,
  label,
}: {
  value: Permission;
  onChange: (p: Permission) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value as Permission)}
      className="h-8 rounded-md border border-border bg-background px-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
    >
      <option value="edit">Can edit</option>
      <option value="view">Can view</option>
    </select>
  );
}

export function ShareDialog({
  documentId,
  title,
  owner,
  currentUserId,
  users,
  initialShares,
}: {
  documentId: string;
  title: string;
  owner: { id: string; name: string };
  currentUserId: string;
  users: U[];
  initialShares: ShareEntry[];
}) {
  const isOwner = owner.id === currentUserId;
  const [shares, setShares] = useState(initialShares);
  const [busyUser, setBusyUser] = useState<string | null>(null);
  const [newPerms, setNewPerms] = useState<Record<string, Permission>>({});

  const sharedIds = new Set(shares.map((s) => s.userId));
  const ownerUser = users.find((u) => u.id === owner.id);
  const candidates = users.filter((u) => u.id !== owner.id && !sharedIds.has(u.id));

  async function grant(user: U, permission: Permission, isChange = false) {
    setBusyUser(user.id);
    const res = await shareDocumentAction(documentId, user.id, permission);
    setBusyUser(null);
    if (!res.ok) return toast.error(res.error);
    setShares(res.data);
    if (isChange) {
      toast.success(`${user.name} can now ${permission === "edit" ? "edit" : "only view"} this document`);
    } else {
      toast.success(`Shared with ${user.name}`, {
        description: `They'll find “${title}” under Shared with me.`,
      });
    }
  }

  async function revoke(entry: ShareEntry) {
    setBusyUser(entry.userId);
    const res = await revokeShareAction(documentId, entry.userId);
    setBusyUser(null);
    if (!res.ok) return toast.error(res.error);
    setShares(res.data);
    toast.success(`Removed access for ${entry.name}`);
  }

  return (
    <Dialog>
      <DialogTrigger render={<Button className="gap-2" aria-label={shares.length ? `Share (${shares.length} people have access)` : "Share"} />}>
        {isOwner ? <Share2 /> : <Lock />}
        <span className="hidden sm:inline">Share</span>
        {shares.length > 0 && (
          <span className="rounded-full bg-primary-foreground/20 px-1.5 text-xs tabular-nums">{shares.length}</span>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="truncate pr-8">Share “{title}”</DialogTitle>
          <DialogDescription>
            {isOwner
              ? "Give other demo users access. They'll see this document under Shared with me."
              : `Only the owner, ${owner.name}, can change who has access.`}
          </DialogDescription>
        </DialogHeader>

        <section aria-labelledby="access-heading">
          <h3 id="access-heading" className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            People with access
          </h3>
          <ul className="flex flex-col gap-1">
            <li className="flex items-center gap-3 rounded-lg px-1 py-1.5">
              <UserAvatar name={owner.name} email={ownerUser?.email} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {owner.name} {owner.id === currentUserId && <span className="font-normal text-muted-foreground">(you)</span>}
                </p>
                <p className="truncate text-xs text-muted-foreground">{ownerUser?.email}</p>
              </div>
              <span className="px-2 text-sm text-muted-foreground">Owner</span>
            </li>
            {shares.map((s) => (
              <li key={s.userId} className="flex items-center gap-3 rounded-lg px-1 py-1.5">
                <UserAvatar name={s.name} email={s.email} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {s.name} {s.userId === currentUserId && <span className="font-normal text-muted-foreground">(you)</span>}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{s.email}</p>
                </div>
                {isOwner ? (
                  <div className="flex items-center gap-1">
                    {busyUser === s.userId && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
                    <PermissionSelect
                      label={`Permission for ${s.name}`}
                      value={s.permission}
                      disabled={busyUser !== null}
                      onChange={(p) => grant({ id: s.userId, name: s.name, email: s.email }, p, true)}
                    />
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove access for ${s.name}`}
                      disabled={busyUser !== null}
                      onClick={() => revoke(s)}
                    >
                      <X />
                    </Button>
                  </div>
                ) : (
                  <span className="px-2 text-sm text-muted-foreground">{s.permission === "edit" ? "Can edit" : "Can view"}</span>
                )}
              </li>
            ))}
          </ul>
        </section>

        {isOwner && (
          <section aria-labelledby="add-heading" className="border-t border-border pt-4">
            <h3 id="add-heading" className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Add people
            </h3>
            {candidates.length === 0 ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Check className="size-4" /> Everyone in this workspace already has access.
              </p>
            ) : (
              <ul className="flex flex-col gap-1">
                {candidates.map((u) => {
                  const perm = newPerms[u.id] ?? "edit";
                  return (
                    <li key={u.id} className="flex items-center gap-3 rounded-lg px-1 py-1.5">
                      <UserAvatar name={u.name} email={u.email} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{u.name}</p>
                        <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                      </div>
                      <PermissionSelect
                        label={`Permission to give ${u.name}`}
                        value={perm}
                        disabled={busyUser !== null}
                        onChange={(p) => setNewPerms((m) => ({ ...m, [u.id]: p }))}
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        disabled={busyUser !== null}
                        onClick={() => grant(u, perm)}
                        aria-label={`Share with ${u.name}`}
                      >
                        {busyUser === u.id ? <Loader2 className="animate-spin" /> : <UserPlus />}
                        Share
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}
      </DialogContent>
    </Dialog>
  );
}
