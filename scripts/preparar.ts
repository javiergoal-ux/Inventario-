// Prepara la base de datos antes de arrancar en producción: aplica las migraciones y,
// solo si todavía no hay ninguna cuenta, crea el primer administrador.
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { ZodError } from "zod";
import { db, pool } from "../src/db";
import { users } from "../src/db/schema";
import { createUser } from "../src/lib/users";

const { DATABASE_URL, ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;

try {
  if (!DATABASE_URL) throw new Error("Falta DATABASE_URL, la dirección de la base de datos.");
  await migrate(db, { migrationsFolder: "drizzle" });
  console.log("Migraciones aplicadas.");
  if ((await db.$count(users)) === 0) {
    if (!email || !password) throw new Error("No hay ninguna cuenta: define ADMIN_EMAIL y ADMIN_PASSWORD.");
    await createUser({ email, password, name: "Administrador", role: "admin" });
    console.log("Primer administrador creado.");
  }
} catch (error) {
  console.error(error instanceof ZodError ? `Primer administrador: ${error.issues[0].message}` : error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
