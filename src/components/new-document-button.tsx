"use client";

import { useFormStatus } from "react-dom";
import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createDocumentAction } from "@/app/actions";
import { cn } from "@/lib/utils";

function Submit({ className, label }: { className?: string; label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" disabled={pending} className={cn("gap-2", className)}>
      {pending ? <Loader2 className="animate-spin" /> : <Plus />}
      {label}
    </Button>
  );
}

export function NewDocumentButton({ className, label = "New document" }: { className?: string; label?: string }) {
  return (
    <form action={createDocumentAction} className="contents">
      <Submit className={className} label={label} />
    </form>
  );
}
