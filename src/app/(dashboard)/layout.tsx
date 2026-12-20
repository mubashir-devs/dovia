import { Suspense } from "react";
import { getDb } from "@/db";
import { requireUser } from "@/lib/auth";
import { listDocuments, listUsers } from "@/lib/documents/service";
import { Logo } from "@/components/logo";
import { NewDocumentButton } from "@/components/new-document-button";
import { ImportDialog } from "@/components/import-dialog";
import { MobileNav, SidebarNav } from "@/components/sidebar-nav";
import { UserMenu } from "@/components/user-menu";
import { SearchInput } from "@/components/search-input";
import { Badge } from "@/components/ui/badge";

export default async function DashboardLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const db = await getDb();
  const [users, mine, shared] = await Promise.all([
    listUsers(db),
    listDocuments(db, user.id, { view: "mine" }),
    listDocuments(db, user.id, { view: "shared" }),
  ]);

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-border bg-card/60 px-3 py-4 md:flex">
        <div className="flex items-center justify-between px-2">
          <Logo />
          <Badge variant="outline" className="text-[10px] font-medium text-muted-foreground">
            Demo
          </Badge>
        </div>
        <div className="mt-5 flex flex-col gap-2 px-1">
          <NewDocumentButton className="w-full" />
          <ImportDialog triggerClassName="w-full" />
        </div>
        <div className="mt-6 px-1">
          <SidebarNav counts={{ mine: mine.length, shared: shared.length }} />
        </div>
        <div className="mt-auto border-t border-border pt-3">
          <UserMenu user={user} users={users} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur">
          <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
            <Logo className="md:hidden" />
            <Suspense fallback={<div className="h-9 max-w-md flex-1" />}>
              <SearchInput className="ml-auto max-w-md flex-1 md:ml-0" />
            </Suspense>
            <div className="md:hidden">
              <UserMenu user={user} users={users} variant="compact" />
            </div>
          </div>
          <div className="flex items-center gap-2 px-4 pb-3 md:hidden">
            <MobileNav />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          <div className="mb-6 flex gap-2 md:hidden">
            <NewDocumentButton className="flex-1" />
            <ImportDialog triggerClassName="flex-1" />
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
