import { addProduct } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { requirePagePermission } from "@/lib/auth";
import { listProducts } from "@/lib/inventory";

export default async function ProductsPage() {
  await requirePagePermission("catalogo");
  const products = await listProducts();
  return (
    <>
      <h1>Productos</h1>
      <ActionForm action={addProduct} submit="Crear producto" className="panel flex flex-wrap gap-4 p-4">
        <label>Referencia<input name="sku" maxLength={50} required /></label>
        <label>Nombre<input name="name" maxLength={200} required /></label>
        <label>Unidad<input name="unit" maxLength={20} defaultValue="ud" required className="w-24" /></label>
        <label>Mínimo<input name="minStock" type="number" min={0} step={1} defaultValue={0} required className="w-28" /></label>
      </ActionForm>
      <div className="panel overflow-x-auto">
        <table className="w-full">
          <thead><tr><th>Referencia</th><th>Nombre</th><th>Unidad</th><th>Mínimo</th></tr></thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}><td>{p.sku}</td><td>{p.name}</td><td>{p.unit}</td><td>{p.minStock}</td></tr>
            ))}
            {products.length === 0 && <tr><td colSpan={4}>Todavía no hay productos.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
