"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Clock, FileText, Users } from "lucide-react";
import { cn } from "@/lib/utils";

export const NAV = [
  { href: "/", label: "Recent", icon: Clock },
  { href: "/mine", label: "My documents", icon: FileText },
  { href: "/shared", label: "Shared with me", icon: Users },
] as const;

export function SidebarNav({ counts }: { counts: { mine: number; shared: number } }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Documents" className="flex flex-col gap-0.5">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = pathname === href;
        const count = href === "/mine" ? counts.mine : href === "/shared" ? counts.shared : null;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
              active ? "bg-brand-soft font-medium text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className={cn("size-4", active && "text-brand")} />
            <span className="flex-1">{label}</span>
            {count !== null && count > 0 && <span className="text-xs tabular-nums text-muted-foreground">{count}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

export function MobileNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Documents" className="flex gap-1 overflow-x-auto">
      {NAV.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? "page" : undefined}
          className={cn(
            "shrink-0 rounded-full px-3 py-1 text-sm transition-colors",
            pathname === href ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted",
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
