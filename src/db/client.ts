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
    // prepare:false keeps us compatible with transaction-mode poolers (Supabase/PgBouncer).
    const client = postgres(url, { prepare: false, max: Number(process.env.DB_POOL_MAX ?? 5) });
    const db = drizzle(client, { schema }) as unknown as Db;
    return { db, kind: "postgres", close: () => client.end() };
  }

  throw new Error(
    "DATABASE_URL must start with postgres://, postgresql:// or pglite: (see .env.example)",
  );
}

export function databaseUrl(): string {
  const url = process.env.DATABASE_URL || "pglite:./.data/pglite";
  // Serverless hosts have ephemeral filesystems: an embedded database there would silently lose data.
  if (url.startsWith("pglite:") && process.env.VERCEL) {
    throw new Error("DATABASE_URL must point to a hosted PostgreSQL database when deployed (got a pglite: URL or none).");
  }
  return url;
}
