"use client";

import { AlertTriangle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center rounded-xl border border-border bg-card px-6 py-16 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle className="size-5" />
      </span>
      <h1 className="mt-4 text-base font-medium">We couldn’t load your documents</h1>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        The database may be unreachable. Please try again{error.digest ? ` (ref ${error.digest})` : ""}.
      </p>
      <Button onClick={reset} variant="outline" className="mt-5 gap-2">
        <RotateCw /> Try again
      </Button>
    </div>
  );
}
