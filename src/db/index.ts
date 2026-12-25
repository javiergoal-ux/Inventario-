import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

// Se reutiliza el pool entre recargas en desarrollo.
const globals = globalThis as unknown as { pool?: Pool };

export const pool = globals.pool ?? new Pool({ connectionString: process.env.DATABASE_URL });
if (process.env.NODE_ENV !== "production") globals.pool = pool;

export const db = drizzle(pool, { schema });
