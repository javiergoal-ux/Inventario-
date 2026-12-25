import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { roleEnum, sessions, users, type Role, type User } from "@/db/schema";
import { AppError, pgCode, UNIQUE_VIOLATION } from "./errors";
import { hashPassword, verifyPassword } from "./password";

const newUser = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("El correo no es válido.")),
  name: z.string().trim().min(1, "Falta el nombre."),
  password: z.string().min(12, "La contraseña debe tener al menos 12 caracteres.").max(200),
  role: z.enum(roleEnum.enumValues),
});

export async function createUser(input: unknown): Promise<void> {
  const { password, ...data } = newUser.parse(input);
  try {
    await db.insert(users).values({ ...data, passwordHash: await hashPassword(password) });
  } catch (error) {
    if (pgCode(error) === UNIQUE_VIOLATION) throw new AppError("Ya existe una cuenta con ese correo.");
    throw error;
  }
}

// Se comprueba aunque el correo no exista, para que el tiempo de respuesta no lo delate.
const dummyHash = hashPassword("sin-cuenta");

export async function authenticate(email: string, password: string): Promise<User | null> {
  const user = await db.query.users.findFirst({ where: eq(users.email, email.trim().toLowerCase()) });
  const valid = await verifyPassword(password, user?.passwordHash ?? (await dummyHash));
  return user && user.active && valid ? user : null;
}

export async function updateUser(actorId: number, id: number, data: { role: Role; active: boolean }) {
  // Evita que el último administrador se quede fuera por error.
  if (actorId === id) throw new AppError("No puedes cambiar tu propio rol ni desactivar tu cuenta.");
  await db.transaction(async (tx) => {
    await tx.update(users).set(data).where(eq(users.id, id));
    if (!data.active) await tx.delete(sessions).where(eq(sessions.userId, id));
  });
}
