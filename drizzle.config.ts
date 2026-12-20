import { defineConfig } from "drizzle-kit";

// Only used to *generate* SQL migrations from src/db/schema.ts (`npm run db:generate`).
// Applying migrations is done by scripts/migrate.ts, which supports both Postgres and PGlite.
export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
});
