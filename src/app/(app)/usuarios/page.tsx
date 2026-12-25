import { addUser, changeUser, resetUserPassword } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { db } from "@/db";
import { roleEnum, users, type Role } from "@/db/schema";
import { requirePagePermission } from "@/lib/auth";

function RoleSelect({ defaultValue }: { defaultValue: Role }) {
  return (
    <select name="role" aria-label="Rol" defaultValue={defaultValue}>
      {roleEnum.enumValues.map((role) => <option key={role} value={role}>{role}</option>)}
    </select>
  );
}

export default async function UsersPage() {
  const me = await requirePagePermission("usuarios");
  const list = await db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role, active: users.active })
    .from(users)
    .orderBy(users.name);
  return (
    <>
      <h1>Usuarios</h1>
      <ActionForm action={addUser} submit="Crear usuario" className="panel flex flex-wrap gap-4 p-4">
        <label>Nombre<input name="name" required /></label>
        <label>Correo<input name="email" type="email" required /></label>
        <label>Contraseña<input name="password" type="password" minLength={12} autoComplete="new-password" required /></label>
        <label>Rol<RoleSelect defaultValue="operario" /></label>
      </ActionForm>
      <div className="panel overflow-x-auto">
        <table className="w-full">
          <thead><tr><th>Nombre</th><th>Correo</th><th>Rol y estado</th><th>Contraseña</th></tr></thead>
          <tbody>
            {list.map((user) => (
              <tr key={user.id}>
                <td>{user.name}</td>
                <td>{user.email}</td>
                <td>
                  {user.id === me.id ? `${user.role} (tu cuenta)` : (
                    <ActionForm
                      key={`${user.role}-${user.active}`}
                      action={changeUser}
                      submit="Guardar"
                      className="flex flex-wrap gap-2"
                    >
                      <input type="hidden" name="id" value={user.id} />
                      <RoleSelect defaultValue={user.role} />
                      <select name="active" aria-label="Estado" defaultValue={user.active ? "si" : "no"}>
                        <option value="si">activo</option>
                        <option value="no">inactivo</option>
                      </select>
                    </ActionForm>
                  )}
                </td>
                <td>
                  {user.id !== me.id && (
                    <details>
                      <summary className="cursor-pointer underline">Cambiar contraseña</summary>
                      <ActionForm action={resetUserPassword} submit="Cambiar" className="mt-2 flex flex-wrap gap-2">
                        <input type="hidden" name="id" value={user.id} />
                        <label>
                          Nueva contraseña
                          <input name="password" type="password" minLength={12} maxLength={200} autoComplete="new-password" required />
                        </label>
                      </ActionForm>
                    </details>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
