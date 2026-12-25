import { requireUser } from "@/lib/auth";
import { stockSummary } from "@/lib/inventory";

export default async function StockPage() {
  await requireUser();
  const items = await stockSummary();
  const low = items.filter((item) => item.low).length;
  return (
    <>
      <h1>Existencias</h1>
      {low > 0 && (
        <p className="mb-4 text-red-700">
          {low === 1 ? "1 producto está por debajo del mínimo." : `${low} productos están por debajo del mínimo.`}
        </p>
      )}
      {/* En el móvil, fichas; desde tamaño mediano, la tabla. */}
      <ul className="panel divide-y divide-stone-200 md:hidden">
        {items.map((item) => (
          <li key={item.id} className="px-4 py-3">
            <div className="flex justify-between gap-4 font-medium">
              <span className="min-w-0 break-words">{item.name}</span>
              <span className={`shrink-0 ${item.low ? "text-red-700" : ""}`}>{item.total} {item.unit}</span>
            </div>
            <p className="break-words">
              {item.places.map((place) => `${place.code}: ${place.quantity}`).join(", ") || "Sin existencias"}
            </p>
            <p className="text-sm break-words text-stone-600">
              {item.sku}, mínimo {item.minStock}
              {item.low && <span className="text-red-700"> (stock bajo)</span>}
            </p>
          </li>
        ))}
        {items.length === 0 && <li className="px-4 py-3">Todavía no hay productos.</li>}
      </ul>
      <div className="panel hidden overflow-x-auto md:block">
        <table className="w-full">
          <thead>
            <tr><th>Referencia</th><th>Producto</th><th>Total</th><th>Mínimo</th><th>Ubicaciones</th></tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>{item.sku}</td>
                <td>{item.name}</td>
                <td className={item.low ? "font-semibold text-red-700" : ""}>
                  {item.total} {item.unit}{item.low && " (stock bajo)"}
                </td>
                <td>{item.minStock}</td>
                <td>{item.places.map((place) => `${place.code}: ${place.quantity}`).join(", ") || "Sin existencias"}</td>
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan={5}>Todavía no hay productos.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
