import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
const globalForDb = globalThis as typeof globalThis & { registerPool?: Pool };
export const pool = (globalForDb.registerPool ??= new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 3,
  idleTimeoutMillis: 15000,
}));
export const db = drizzle(pool);
