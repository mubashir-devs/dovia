import { loadEnv } from "./env";
loadEnv();

import { createDb, databaseUrl } from "../src/db/client";
import { seed } from "../src/db/seed-data";

async function main() {
  const handle = await createDb(databaseUrl());
  const result = await seed(handle.db);
  await handle.close();
  console.log(`Seed complete: ${result.users} demo users, ${result.createdDocs} sample documents created.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
