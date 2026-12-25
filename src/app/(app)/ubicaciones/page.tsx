import { addLocation } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { requirePagePermission } from "@/lib/auth";
import { listLocations } from "@/lib/inventory";

export default async function LocationsPage() {
  await requirePagePermission("catalogo");
  const locations = await listLocations();
  return (
    <>
      <h1>Ubicaciones</h1>
      <ActionForm action={addLocation} submit="Crear ubicación" className="panel flex flex-wrap gap-4 p-4">
        <label>Código<input name="code" maxLength={50} required /></label>
        <label>Nombre<input name="name" maxLength={200} required /></label>
      </ActionForm>
      <div className="panel overflow-x-auto">
        <table className="w-full">
          <thead><tr><th>Código</th><th>Nombre</th></tr></thead>
          <tbody>
            {locations.map((l) => <tr key={l.id}><td>{l.code}</td><td>{l.name}</td></tr>)}
            {locations.length === 0 && <tr><td colSpan={2}>Todavía no hay ubicaciones.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
