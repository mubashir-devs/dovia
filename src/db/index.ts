import "server-only";
import { createDb, databaseUrl, type Db, type DbHandle } from "./client";

// Reuse one connection per server process (and across dev hot reloads).
const globalForDb = globalThis as unknown as { __doviaDb?: Promise<DbHandle> };

export async function getDb(): Promise<Db> {
  if (!globalForDb.__doviaDb) {
    globalForDb.__doviaDb = createDb(databaseUrl()).catch((err) => {
      globalForDb.__doviaDb = undefined;
      throw err;
    });
  }
  return (await globalForDb.__doviaDb).db;
}

export type { Db };
