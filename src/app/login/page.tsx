import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { listUsers } from "@/lib/documents/service";
import { LogoMark } from "@/components/logo";
import { DemoUserPicker } from "./demo-user-picker";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");
  const users = await listUsers(await getDb());

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center text-center">
          <LogoMark className="size-10" />
          <h1 className="mt-4 text-xl font-semibold tracking-tight">Sign in to Dovia</h1>
          <p className="mt-1 text-sm text-muted-foreground">Choose a demo account to continue.</p>
        </div>
        <div className="mt-8 rounded-xl border border-border bg-card p-2 shadow-sm">
          {users.length === 0 ? (
            <p className="p-4 text-center text-sm text-muted-foreground">
              No demo users found. Run <code className="rounded bg-muted px-1">npm run db:seed</code> and reload.
            </p>
          ) : (
            <DemoUserPicker users={users} />
          )}
        </div>
        <p className="mt-6 text-center text-xs leading-relaxed text-muted-foreground">
          This is a demonstration sign-in with no passwords. It is <strong className="font-medium">not</strong>{" "}
          production-grade authentication.
        </p>
      </div>
    </main>
  );
}
