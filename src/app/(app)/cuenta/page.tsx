import { changePassword } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { requireUser } from "@/lib/auth";

export default async function AccountPage() {
  await requireUser();
  return (
    <>
      <h1>Tu cuenta</h1>
      <h2>Cambiar contraseña</h2>
      <ActionForm action={changePassword} submit="Cambiar contraseña" className="panel flex max-w-sm flex-col gap-4 p-4">
        <label>
          Contraseña actual
          <input name="current" type="password" maxLength={200} autoComplete="current-password" required />
        </label>
        <label>
          Contraseña nueva (mínimo 12 caracteres)
          <input name="password" type="password" minLength={12} maxLength={200} autoComplete="new-password" required />
        </label>
        <label>
          Repite la contraseña nueva
          <input name="repeat" type="password" minLength={12} maxLength={200} autoComplete="new-password" required />
        </label>
      </ActionForm>
    </>
  );
}
