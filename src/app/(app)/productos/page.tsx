import Link from "next/link";
import { addProduct } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { ArchivedList } from "@/components/archived-list";
import { ProductFields } from "@/components/catalog-fields";
import { requirePagePermission } from "@/lib/auth";
import { listProducts } from "@/lib/inventory";

export default async function ProductsPage() {
  await requirePagePermission("catalogo");
  const [products, archived] = await Promise.all([listProducts(), listProducts(true)]);
  return (
    <>
      <h1>Productos</h1>
      <ActionForm action={addProduct} submit="Crear producto" className="panel flex flex-wrap gap-4 p-4">
        <ProductFields />
      </ActionForm>
      <div className="panel overflow-x-auto">
        <table className="w-full">
          <thead><tr><th>Referencia</th><th>Nombre</th><th>Unidad</th><th>Mínimo</th><th><span className="sr-only">Acciones</span></th></tr></thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td>{p.sku}</td>
                <td>{p.name}</td>
                <td>{p.unit}</td>
                <td>{p.minStock}</td>
                <td><Link href={`/productos/${p.id}`} aria-label={`Editar ${p.name}`} className="underline">Editar</Link></td>
              </tr>
            ))}
            {products.length === 0 && <tr><td colSpan={5}>Todavía no hay productos.</td></tr>}
          </tbody>
        </table>
      </div>
      <ArchivedList items={archived.map((p) => ({ href: `/productos/${p.id}`, label: `${p.sku} · ${p.name}` }))} />
    </>
  );
}
