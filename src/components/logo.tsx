import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("size-6", className)}>
      <rect x="2" y="2" width="20" height="20" rx="6" fill="var(--brand)" />
      <path d="M8 7h5.2a4.8 4.8 0 0 1 0 9.6H8z" fill="none" stroke="white" strokeWidth="2" strokeLinejoin="round" />
      <path d="M8 11.8h3.2" stroke="white" strokeWidth="2" strokeLinecap="round" opacity="0.65" />
    </svg>
  );
}

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn("flex items-center gap-2 rounded-md text-[15px] font-semibold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/50", className)}
      aria-label="Dovia home"
    >
      <LogoMark />
      <span>Dovia</span>
    </Link>
  );
}
