// Uso: ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run crear-admin
import { pool } from "../src/db";
import { createUser } from "../src/lib/users";

const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password, ADMIN_NAME: name = "Administrador" } = process.env;

try {
  if (!email || !password) throw new Error("Define ADMIN_EMAIL y ADMIN_PASSWORD.");
  await createUser({ email, password, name, role: "admin" });
  console.log("Administrador creado.");
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
