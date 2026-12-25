import type { Role } from "@/db/schema";

const permissions = {
  movimientos: ["admin", "encargado", "operario"],
  catalogo: ["admin", "encargado"],
  usuarios: ["admin"],
} satisfies Record<string, Role[]>;

export type Permission = keyof typeof permissions;

export function can(role: Role, permission: Permission): boolean {
  return (permissions[permission] as Role[]).includes(role);
}
