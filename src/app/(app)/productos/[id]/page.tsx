import Link from "next/link";
import { notFound } from "next/navigation";
import { archiveProduct, editProduct } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { ArchiveForm } from "@/components/archive-form";
import { ProductFields } from "@/components/catalog-fields";
import { requirePagePermission } from "@/lib/auth";
import { findProduct } from "@/lib/inventory";

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePagePermission("catalogo");
  const product = await findProduct((await params).id);
  if (!product) notFound();
  return (
    <>
      <h1>Editar producto</h1>
      <ActionForm action={editProduct} submit="Guardar cambios" className="panel flex flex-wrap gap-4 p-4">
        <input type="hidden" name="id" value={product.id} />
        <ProductFields product={product} />
      </ActionForm>
      <ArchiveForm action={archiveProduct} id={product.id} archived={product.archived} />
      <Link href="/productos" className="underline">Volver a productos</Link>
    </>
  );
}
