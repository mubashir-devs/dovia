import path from "node:path";
import { mkdirSync } from "node:fs";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export interface DbHandle {
  db: Db;
  kind: "pglite" | "postgres";
  close: () => Promise<void>;
}

/**
 * Creates a database connection from a URL.
 *
 * - `postgres://` / `postgresql://` → real PostgreSQL (Supabase, Neon, RDS…). Used in production.
 * - `pglite:<dir>` → embedded PostgreSQL (PGlite) persisted to a local directory. Zero-install local dev.
 * - `pglite:memory` → in-memory PGlite. Used by the automated tests.
 *
 * Both paths run the exact same schema and SQL migrations.
 */
export async function createDb(url: string): Promise<DbHandle> {
  if (url.startsWith("pglite:")) {
    const target = url.slice("pglite:".length) || "./.data/pglite";
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    let client;
    if (target === "memory") {
      client = new PGlite();
    } else {
      // Local-dev only path; tell Turbopack not to trace the whole project because of it.
      const dir = path.resolve(/*turbopackIgnore: true*/ process.cwd(), target);
      mkdirSync(dir, { recursive: true });
      client = new PGlite(dir);
    }
    const db = drizzle(client, { schema }) as unknown as Db;
    return { db, kind: "pglite", close: () => client.close() };
  }

  if (url.startsWith("postgres://") || url.startsWith("postgresql://")) {
    const { default: postgres } = await import("postgres");
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { url: cleanUrl, options } = splitPgUrl(url);
    // prepare:false keeps us compatible with transaction-mode poolers (Neon, Supabase/PgBouncer).
    const client = postgres(cleanUrl, { prepare: false, max: Number(process.env.DB_POOL_MAX ?? 5), ...options });
    const db = drizzle(client, { schema }) as unknown as Db;
    return { db, kind: "postgres", close: () => client.end() };
  }

  throw new Error(
    "DATABASE_URL must start with postgres://, postgresql:// or pglite: (see .env.example)",
  );
}

const DRIVER_URL_PARAMS = ["channel_binding", "target_session_attrs", "require_auth"] as const;

/**
 * The `postgres` driver forwards URL query parameters it doesn't recognise to the server as
 * startup settings. libpq-style parameters that hosted providers put in their connection strings
 * (e.g. Neon's `channel_binding=require`) would then be rejected by Postgres as unknown settings,
 * so move them out of the URL and into the driver's own options. `sslmode` is handled natively.
 */
export function splitPgUrl(url: string): { url: string; options: Record<string, string> } {
  const parsed = new URL(url);
  const options: Record<string, string> = {};
  for (const key of DRIVER_URL_PARAMS) {
    const value = parsed.searchParams.get(key);
    if (value !== null) {
      options[key] = value;
      parsed.searchParams.delete(key);
    }
  }
  return { url: parsed.toString(), options };
}

export function databaseUrl(): string {
  const url = process.env.DATABASE_URL || "pglite:./.data/pglite";
  // Serverless hosts have ephemeral filesystems: an embedded database there would silently lose data.
  if (url.startsWith("pglite:") && process.env.VERCEL) {
    throw new Error("DATABASE_URL must point to a hosted PostgreSQL database when deployed (got a pglite: URL or none).");
  }
  return url;
}
