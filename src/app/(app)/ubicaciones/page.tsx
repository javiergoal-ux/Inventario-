import Link from "next/link";
import { addLocation } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { ArchivedList } from "@/components/archived-list";
import { LocationFields } from "@/components/catalog-fields";
import { requirePagePermission } from "@/lib/auth";
import { listLocations } from "@/lib/inventory";

export default async function LocationsPage() {
  await requirePagePermission("catalogo");
  const [locations, archived] = await Promise.all([listLocations(), listLocations(true)]);
  return (
    <>
      <h1>Ubicaciones</h1>
      <ActionForm action={addLocation} submit="Crear ubicación" className="panel flex flex-wrap gap-4 p-4">
        <LocationFields />
      </ActionForm>
      <div className="panel overflow-x-auto">
        <table className="w-full">
          <thead><tr><th>Código</th><th>Nombre</th><th><span className="sr-only">Acciones</span></th></tr></thead>
          <tbody>
            {locations.map((l) => (
              <tr key={l.id}>
                <td>{l.code}</td>
                <td>{l.name}</td>
                <td><Link href={`/ubicaciones/${l.id}`} aria-label={`Editar ${l.name}`} className="underline">Editar</Link></td>
              </tr>
            ))}
            {locations.length === 0 && <tr><td colSpan={3}>Todavía no hay ubicaciones.</td></tr>}
          </tbody>
        </table>
      </div>
      <ArchivedList items={archived.map((l) => ({ href: `/ubicaciones/${l.id}`, label: `${l.code} · ${l.name}` }))} />
    </>
  );
}
