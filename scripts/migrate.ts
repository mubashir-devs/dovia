import { loadEnv } from "./env";
loadEnv();

import { migrate as migratePg } from "drizzle-orm/postgres-js/migrator";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { createDb, databaseUrl } from "../src/db/client";

async function main() {
  // Prefer a direct (non-pooled) connection for DDL when the host provides one
  // (Neon's Vercel integration sets DATABASE_URL_UNPOOLED; Prisma-style setups use DIRECT_URL).
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DIRECT_URL || databaseUrl();
  const handle = await createDb(url);
  const migrationsFolder = "./drizzle";
  console.log(`Applying migrations to ${handle.kind} database…`);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = handle.db as any;
  if (handle.kind === "pglite") await migratePglite(db, { migrationsFolder });
  else await migratePg(db, { migrationsFolder });
  await handle.close();
  console.log("Migrations applied.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
