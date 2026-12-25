import { eq, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { loginAttempts, roleEnum, sessions, users, type Role, type User } from "@/db/schema";
import { AppError, pgCode, UNIQUE_VIOLATION } from "./errors";
import { hashPassword, verifyPassword } from "./password";

const MAX_PER_EMAIL = 5;
// Más alto, porque todo el almacén puede salir a internet con la misma dirección.
const MAX_PER_IP = 30;
const WINDOW_MINUTES = 15;

const emailInput = z.string().trim().toLowerCase().max(254).pipe(z.email("El correo no es válido."));
const newPassword = z
  .string()
  .min(12, "La contraseña debe tener al menos 12 caracteres.")
  .max(200, "La contraseña es demasiado larga.");

const newUser = z.object({
  email: emailInput,
  name: z.string().trim().min(1, "Falta el nombre."),
  password: newPassword,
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

/**
 * Cuenta el intento antes de comprobar la contraseña, para que varios a la vez no se salten el límite.
 * Los intentos bloqueados no alargan la espera.
 */
async function countAttempt(key: string, max: number) {
  await db
    .delete(loginAttempts)
    .where(lt(loginAttempts.startedAt, sql`now() - make_interval(mins => ${WINDOW_MINUTES})`));
  const [{ count }] = await db
    .insert(loginAttempts)
    .values({ key })
    .onConflictDoUpdate({ target: loginAttempts.key, set: { count: sql`${loginAttempts.count} + 1` } })
    .returning({ count: loginAttempts.count });
  if (count > max) {
    throw new AppError(`Demasiados intentos. Espera ${WINDOW_MINUTES} minutos y vuelve a probar.`);
  }
}

const emailKey = (email: string) => `correo:${email}`;

export async function authenticate(emailText: string, password: string, ip: string | null = null): Promise<User | null> {
  const { data: email } = emailInput.safeParse(emailText);
  if (!email) return null;
  // Primero la dirección: si está bloqueada, no gasta los intentos de la cuenta.
  if (ip) await countAttempt(`ip:${ip}`, MAX_PER_IP);
  await countAttempt(emailKey(email), MAX_PER_EMAIL);
  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  const valid = await verifyPassword(password, user?.passwordHash ?? (await dummyHash));
  if (!user || !user.active || !valid) return null;
  await db.delete(loginAttempts).where(eq(loginAttempts.key, emailKey(email)));
  if (ip) {
    // Solo se descuenta este acierto: tener una cuenta propia no pone a cero los fallos de la dirección.
    await db.update(loginAttempts).set({ count: sql`${loginAttempts.count} - 1` }).where(eq(loginAttempts.key, `ip:${ip}`));
  }
  return user;
}

/** Guarda la contraseña y cierra todas las sesiones de la cuenta. */
async function savePassword(id: number, password: string) {
  const passwordHash = await hashPassword(password);
  await db.transaction(async (tx) => {
    const [user] = await tx.update(users).set({ passwordHash }).where(eq(users.id, id)).returning({ email: users.email });
    if (!user) throw new AppError("El usuario no existe.");
    await tx.delete(sessions).where(eq(sessions.userId, id));
    await tx.delete(loginAttempts).where(eq(loginAttempts.key, emailKey(user.email)));
  });
}

const ownPassword = z
  .object({ current: z.string().max(200), password: newPassword, repeat: z.string() })
  .refine((data) => data.password === data.repeat, { message: "Las contraseñas nuevas no coinciden." });

export async function changeOwnPassword(id: number, input: unknown) {
  const { current, password } = ownPassword.parse(input);
  const user = await db.query.users.findFirst({ where: eq(users.id, id) });
  if (!user) throw new AppError("El usuario no existe.");
  // Mismo límite que al entrar: una sesión robada no sirve para adivinar la contraseña.
  await countAttempt(emailKey(user.email), MAX_PER_EMAIL);
  if (!(await verifyPassword(current, user.passwordHash))) throw new AppError("La contraseña actual no es correcta.");
  await savePassword(id, password);
}

export async function resetPassword(actorId: number, id: number, password: unknown) {
  if (actorId === id) throw new AppError("Cambia tu contraseña desde tu cuenta.");
  await savePassword(id, newPassword.parse(password));
}

export async function updateUser(actorId: number, id: number, data: { role: Role; active: boolean }) {
  // Evita que el último administrador se quede fuera por error.
  if (actorId === id) throw new AppError("No puedes cambiar tu propio rol ni desactivar tu cuenta.");
  await db.transaction(async (tx) => {
    await tx.update(users).set(data).where(eq(users.id, id));
    if (!data.active) await tx.delete(sessions).where(eq(sessions.userId, id));
  });
}
