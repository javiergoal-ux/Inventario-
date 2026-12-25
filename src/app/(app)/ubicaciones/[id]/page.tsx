import Link from "next/link";
import { notFound } from "next/navigation";
import { archiveLocation, editLocation } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { ArchiveForm } from "@/components/archive-form";
import { LocationFields } from "@/components/catalog-fields";
import { requirePagePermission } from "@/lib/auth";
import { findLocation } from "@/lib/inventory";

export default async function EditLocationPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePagePermission("catalogo");
  const location = await findLocation((await params).id);
  if (!location) notFound();
  return (
    <>
      <h1>Editar ubicación</h1>
      <ActionForm action={editLocation} submit="Guardar cambios" className="panel flex flex-wrap gap-4 p-4">
        <input type="hidden" name="id" value={location.id} />
        <LocationFields location={location} />
      </ActionForm>
      <ArchiveForm action={archiveLocation} id={location.id} archived={location.archived} />
      <Link href="/ubicaciones" className="underline">Volver a ubicaciones</Link>
    </>
  );
}
