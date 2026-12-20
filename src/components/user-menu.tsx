"use client";

import { useTransition } from "react";
import { Check, LogOut, Users } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UserAvatar } from "@/components/user-avatar";
import { signInAction, signOutAction } from "@/app/actions";
import { cn } from "@/lib/utils";

type U = { id: string; name: string; email: string };

export function UserMenu({
  user,
  users,
  variant = "full",
}: {
  user: U;
  users: U[];
  variant?: "full" | "compact";
}) {
  const [pending, startTransition] = useTransition();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Account: ${user.name}. Switch demo user`}
        disabled={pending}
        className={cn(
          "flex items-center gap-2.5 rounded-lg text-left outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-muted",
          variant === "full" ? "w-full p-2" : "p-1",
        )}
      >
        <UserAvatar name={user.name} email={user.email} />
        {variant === "full" && (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{user.name}</span>
            <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={variant === "full" ? "start" : "end"} side={variant === "full" ? "top" : "bottom"} className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center gap-1.5">
            <Users className="size-3.5" /> Switch demo user
          </DropdownMenuLabel>
          {users.map((u) => (
            <DropdownMenuItem
              key={u.id}
              onClick={() => {
                if (u.id !== user.id) startTransition(() => signInAction(u.id).then(() => undefined));
              }}
              className="gap-2.5 py-1.5"
            >
              <UserAvatar name={u.name} email={u.email} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{u.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{u.email}</span>
              </span>
              {u.id === user.id && <Check className="size-4 text-brand" aria-label="Current user" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => startTransition(() => signOutAction())} className="gap-2">
          <LogOut className="size-4" /> Sign out
        </DropdownMenuItem>
        <p className="px-2 pt-1 pb-1.5 text-[11px] leading-snug text-muted-foreground">
          Demo accounts only — no passwords. Not production authentication.
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
