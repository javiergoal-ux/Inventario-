"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { roleEnum } from "@/db/schema";
import { endSession, requirePermission, requireUser, startSession } from "@/lib/auth";
import { clientIp } from "@/lib/client-ip";
import { AppError } from "@/lib/errors";
import {
  createLocation, createProduct, registerMovement, setLocationArchived, setProductArchived, updateLocation, updateProduct,
} from "@/lib/inventory";
import type { Permission } from "@/lib/permissions";
import { authenticate, changeOwnPassword, createUser, resetPassword, updateUser } from "@/lib/users";

export type FormState = { error?: string; ok?: string };

/** Con `permission` a null basta con haber iniciado sesión. */
async function run(
  permission: Permission | null,
  ok: string,
  work: (user: { id: number }) => Promise<void>,
): Promise<FormState> {
  try {
    await work(permission ? await requirePermission(permission) : await requireUser());
  } catch (error) {
    if (error instanceof AppError) return { error: error.message };
    if (error instanceof z.ZodError) return { error: error.issues[0].message };
    throw error;
  }
  revalidatePath("/", "layout");
  return { ok };
}

export async function login(_: FormState, form: FormData): Promise<FormState> {
  try {
    const user = await authenticate(String(form.get("email") ?? ""), String(form.get("password") ?? ""), await clientIp());
    if (!user) return { error: "El correo o la contraseña no son correctos." };
    await startSession(user.id);
  } catch (error) {
    if (error instanceof AppError) return { error: error.message };
    throw error;
  }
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

export async function archiveProduct(_: FormState, form: FormData) {
  const archived = form.get("archived") === "si";
  return run("catalogo", archived ? "Producto archivado." : "Producto recuperado.", () =>
    setProductArchived(form.get("id"), archived),
  );
}

export async function archiveLocation(_: FormState, form: FormData) {
  const archived = form.get("archived") === "si";
  return run("catalogo", archived ? "Ubicación archivada." : "Ubicación recuperada.", () =>
    setLocationArchived(form.get("id"), archived),
  );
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

export async function changePassword(_: FormState, form: FormData) {
  return run(null, "Contraseña cambiada. Se han cerrado tus otras sesiones.", async (user) => {
    await changeOwnPassword(user.id, Object.fromEntries(form));
    await startSession(user.id);
  });
}

export async function resetUserPassword(_: FormState, form: FormData) {
  return run("usuarios", "Contraseña cambiada.", async (user) => {
    const id = userChange.shape.id.parse(form.get("id"));
    await resetPassword(user.id, id, form.get("password"));
  });
}
