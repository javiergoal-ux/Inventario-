import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

// Se reutiliza el pool entre recargas en desarrollo.
const globals = globalThis as unknown as { pool?: Pool };

function createPool() {
  const created = new Pool({ connectionString: process.env.DATABASE_URL });
  // Neon corta las conexiones inactivas al dormirse. Sin este aviso, Node cerraría la aplicación;
  // el pool descarta la conexión y abre otra cuando hace falta.
  created.on("error", (error) => console.warn("Conexión inactiva cerrada:", error.message));
  return created;
}

export const pool = globals.pool ?? createPool();
if (process.env.NODE_ENV !== "production") globals.pool = pool;

export const db = drizzle(pool, { schema });
