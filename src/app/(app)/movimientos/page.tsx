import { addMovement } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { MovementFields } from "@/components/movement-fields";
import { requirePagePermission } from "@/lib/auth";
import { listLocations, listProducts, recentMovements } from "@/lib/inventory";

const date = new Intl.DateTimeFormat("es", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: process.env.APP_TIME_ZONE || "UTC",
});

export default async function MovementsPage() {
  await requirePagePermission("movimientos");
  const [products, locations, movements] = await Promise.all([listProducts(), listLocations(), recentMovements()]);
  return (
    <>
      <h1>Movimientos</h1>
      <ActionForm action={addMovement} submit="Registrar" className="panel flex flex-wrap gap-4 p-4">
        <MovementFields
          products={products.map((p) => ({ id: p.id, label: `${p.sku} · ${p.name}` }))}
          locations={locations.map((l) => ({ id: l.id, label: `${l.code} · ${l.name}` }))}
        />
      </ActionForm>
      <h2>Últimos 50</h2>
      {/* En el móvil, fichas; desde tamaño mediano, la tabla. */}
      <ul className="panel divide-y divide-stone-200 md:hidden">
        {movements.map((m) => (
          <li key={m.id} className="px-4 py-3">
            <div className="flex justify-between gap-4 font-medium">
              <span className="min-w-0 break-words">{m.product}</span>
              <span className="shrink-0">{m.quantity} {m.unit}</span>
            </div>
            <p className="break-words">
              <span className="capitalize">{m.type}</span>
              {m.from && ` de ${m.from}`}
              {m.to && ` a ${m.to}`}
            </p>
            <p className="text-sm text-stone-600">{date.format(m.createdAt)}, {m.user}</p>
            {m.note && <p className="text-sm break-words text-stone-600">Nota: {m.note}</p>}
          </li>
        ))}
        {movements.length === 0 && <li className="px-4 py-3">Todavía no hay movimientos.</li>}
      </ul>
      <div className="panel hidden overflow-x-auto md:block">
        <table className="w-full">
          <thead>
            <tr><th>Fecha</th><th>Tipo</th><th>Producto</th><th>Cantidad</th><th>Origen</th><th>Destino</th><th>Usuario</th><th>Nota</th></tr>
          </thead>
          <tbody>
            {movements.map((m) => (
              <tr key={m.id}>
                <td className="whitespace-nowrap">{date.format(m.createdAt)}</td>
                <td className="capitalize">{m.type}</td>
                <td>{m.product}</td>
                <td>{m.quantity} {m.unit}</td>
                <td>{m.from}</td>
                <td>{m.to}</td>
                <td>{m.user}</td>
                <td>{m.note}</td>
              </tr>
            ))}
            {movements.length === 0 && <tr><td colSpan={8}>Todavía no hay movimientos.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
