import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <FileQuestion className="size-5" />
      </span>
      <h1 className="mt-4 text-lg font-semibold">Document not found</h1>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        It may have been deleted, or the link is incorrect.
      </p>
      <Link href="/" className={buttonVariants({ variant: "outline", className: "mt-6" })}>
        Back to documents
      </Link>
    </main>
  );
}
