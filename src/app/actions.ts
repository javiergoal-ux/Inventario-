"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { roleEnum } from "@/db/schema";
import { endSession, requirePermission, startSession } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { createLocation, createProduct, registerMovement, updateLocation, updateProduct } from "@/lib/inventory";
import type { Permission } from "@/lib/permissions";
import { authenticate, createUser, updateUser } from "@/lib/users";

export type FormState = { error?: string; ok?: string };

async function run(
  permission: Permission,
  ok: string,
  work: (user: { id: number }) => Promise<void>,
): Promise<FormState> {
  try {
    await work(await requirePermission(permission));
  } catch (error) {
    if (error instanceof AppError) return { error: error.message };
    if (error instanceof z.ZodError) return { error: error.issues[0].message };
    throw error;
  }
  revalidatePath("/", "layout");
  return { ok };
}

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const user = await authenticate(String(form.get("email") ?? ""), String(form.get("password") ?? ""));
  if (!user) return { error: "El correo o la contraseña no son correctos." };
  await startSession(user.id);
  redirect("/");
}

export async function logout() {
  await endSession();
  redirect("/login");
}

export async function addMovement(_: FormState, form: FormData) {
  return run("movimientos", "Movimiento registrado.", (user) => registerMovement(user.id, Object.fromEntries(form)));
}

export async function addProduct(_: FormState, form: FormData) {
  return run("catalogo", "Producto creado.", () => createProduct(Object.fromEntries(form)));
}

export async function addLocation(_: FormState, form: FormData) {
  return run("catalogo", "Ubicación creada.", () => createLocation(Object.fromEntries(form)));
}

export async function editProduct(_: FormState, form: FormData) {
  return run("catalogo", "Cambios guardados.", () => updateProduct(form.get("id"), Object.fromEntries(form)));
}

export async function editLocation(_: FormState, form: FormData) {
  return run("catalogo", "Cambios guardados.", () => updateLocation(form.get("id"), Object.fromEntries(form)));
}

export async function addUser(_: FormState, form: FormData) {
  return run("usuarios", "Usuario creado.", () => createUser(Object.fromEntries(form)));
}

const userChange = z.object({
  id: z.coerce.number().int().positive(),
  role: z.enum(roleEnum.enumValues),
  active: z.enum(["si", "no"]).transform((value) => value === "si"),
});

export async function changeUser(_: FormState, form: FormData) {
  return run("usuarios", "Guardado.", async (user) => {
    const { id, ...data } = userChange.parse(Object.fromEntries(form));
    await updateUser(user.id, id, data);
  });
}
