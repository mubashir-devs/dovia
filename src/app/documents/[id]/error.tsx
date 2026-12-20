"use client";

import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";

export default function DocumentError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main role="alert" className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle className="size-5" />
      </span>
      <h1 className="mt-4 text-lg font-semibold">This document couldn’t be loaded</h1>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">Something went wrong on our side. Your saved work is safe.</p>
      <div className="mt-6 flex gap-2">
        <Button onClick={reset}>Try again</Button>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          Back to documents
        </Link>
      </div>
    </main>
  );
}
