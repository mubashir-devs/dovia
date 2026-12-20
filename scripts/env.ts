// Minimal .env loader for CLI scripts (Next.js loads .env files itself for the app).
import { existsSync } from "node:fs";

export function loadEnv() {
  for (const file of [".env.local", ".env"]) {
    if (existsSync(file)) process.loadEnvFile(file);
  }
}
