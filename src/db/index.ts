import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
const globalForDb = globalThis as typeof globalThis & { registerPool?: Pool };
const rawUrl = process.env.DATABASE_URL;
const isLocal = !!rawUrl && /localhost|127\.0\.0\.1/.test(rawUrl);
let connectionString = rawUrl;
if (rawUrl && !isLocal) {
  try {
    const parsed = new URL(rawUrl);
    parsed.searchParams.delete("sslmode");
    connectionString = parsed.toString();
  } catch {
    // leave rawUrl as-is if it cannot be parsed
  }
}
export const pool = (globalForDb.registerPool ??= new Pool({
  connectionString,
  max: 3,
  idleTimeoutMillis: 15000,
  ...(isLocal ? {} : { ssl: { rejectUnauthorized: false } }),
}));
export const db = drizzle(pool);
