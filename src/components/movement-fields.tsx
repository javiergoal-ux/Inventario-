"use client";

import { useState } from "react";

type Option = { id: number; label: string };

export function MovementFields({ products, locations }: { products: Option[]; locations: Option[] }) {
  const [type, setType] = useState("entrada");
  return (
    <>
      <label>
        Tipo
        <select name="type" value={type} onChange={(event) => setType(event.target.value)}>
          <option value="entrada">Entrada</option>
          <option value="salida">Salida</option>
          <option value="traslado">Traslado</option>
        </select>
      </label>
      <Select label="Producto" name="productId" options={products} />
      {type !== "entrada" && <Select label="Origen" name="fromLocationId" options={locations} />}
      {type !== "salida" && <Select label="Destino" name="toLocationId" options={locations} />}
      <label>
        Cantidad
        <input name="quantity" type="number" min={1} step={1} required className="w-28" />
      </label>
      <label>
        Nota (opcional)
        <input name="note" maxLength={500} />
      </label>
    </>
  );
}

function Select({ label, name, options }: { label: string; name: string; options: Option[] }) {
  return (
    <label>
      {label}
      <select name={name} required defaultValue="">
        <option value="" disabled>Elige…</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}
