import { redirect } from "next/navigation";
import { login } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { currentUser } from "@/lib/auth";

export default async function LoginPage() {
  if (await currentUser()) redirect("/");
  return (
    <main className="mx-auto max-w-sm px-4 py-24">
      <h1>Inventario</h1>
      <ActionForm action={login} submit="Entrar" className="panel flex flex-col gap-4 p-6">
        <label>Correo<input name="email" type="email" autoComplete="username" required /></label>
        <label>Contraseña<input name="password" type="password" autoComplete="current-password" required /></label>
      </ActionForm>
    </main>
  );
}
