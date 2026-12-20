/**
 * DEMO-ONLY AUTHENTICATION.
 *
 * Users "sign in" by picking a seeded demo account — there are no passwords.
 * The session is an HMAC-signed cookie holding the user id, so it can't be forged
 * by editing the cookie, but this is NOT production authentication. Replace with a
 * real provider (Auth.js, Clerk, Supabase Auth…) before handling real users.
 */
import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHmac, timingSafeEqual } from "node:crypto";
import { getDb } from "@/db";
import { getUser } from "@/lib/documents/service";

export const SESSION_COOKIE = "dovia_session";
const DEV_SECRET = "dovia-dev-only-insecure-secret";

function secret(): string {
  const s = process.env.SESSION_SECRET;
  const isPlaceholder = s === "replace-me-with-a-long-random-string"; // value from .env.example
  if (s && s.length >= 16 && !(isPlaceholder && process.env.NODE_ENV === "production")) return s;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET (16+ chars) must be set in production");
  }
  return DEV_SECRET;
}

function sign(userId: string) {
  return createHmac("sha256", secret()).update(userId).digest("base64url");
}

export function encodeSession(userId: string) {
  return `${userId}.${sign(userId)}`;
}

export function decodeSession(value: string | undefined): string | null {
  if (!value) return null;
  const i = value.lastIndexOf(".");
  if (i <= 0) return null;
  const userId = value.slice(0, i);
  const given = Buffer.from(value.slice(i + 1));
  const expected = Buffer.from(sign(userId));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return userId;
}

export type CurrentUser = { id: string; name: string; email: string };

/** The signed-in demo user, or null. Memoized per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const store = await cookies();
  const userId = decodeSession(store.get(SESSION_COOKIE)?.value);
  if (!userId) return null;
  return getUser(await getDb(), userId);
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function setSession(userId: string) {
  const store = await cookies();
  store.set(SESSION_COOKIE, encodeSession(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearSession() {
  (await cookies()).delete(SESSION_COOKIE);
}
