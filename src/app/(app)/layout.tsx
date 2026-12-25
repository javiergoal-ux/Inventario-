import Link from "next/link";
import { logout } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const links = [
    { href: "/", label: "Existencias", show: true },
    { href: "/movimientos", label: "Movimientos", show: can(user.role, "movimientos") },
    { href: "/productos", label: "Productos", show: can(user.role, "catalogo") },
    { href: "/ubicaciones", label: "Ubicaciones", show: can(user.role, "catalogo") },
    { href: "/usuarios", label: "Usuarios", show: can(user.role, "usuarios") },
  ];
  return (
    <>
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <nav className="flex flex-wrap gap-x-5 gap-y-2">
            {links.filter((link) => link.show).map((link) => (
              <Link key={link.href} href={link.href} className="hover:underline">{link.label}</Link>
            ))}
          </nav>
          <form action={logout} className="ml-auto flex items-center gap-4 text-sm">
            <Link href="/cuenta" className="underline">{user.name} ({user.role})</Link>
            <button className="cursor-pointer underline">Salir</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </>
  );
}
