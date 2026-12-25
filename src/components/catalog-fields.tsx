type Product = { sku: string; name: string; unit: string; minStock: number };
type Location = { code: string; name: string };

export function ProductFields({ product }: { product?: Product }) {
  return (
    <>
      <label>Referencia<input name="sku" maxLength={50} defaultValue={product?.sku} required /></label>
      <label>Nombre<input name="name" maxLength={200} defaultValue={product?.name} required /></label>
      <label>Unidad<input name="unit" maxLength={20} defaultValue={product?.unit ?? "ud"} required className="w-24" /></label>
      <label>
        Mínimo
        <input name="minStock" type="number" min={0} step={1} defaultValue={product?.minStock ?? 0} required className="w-28" />
      </label>
    </>
  );
}

export function LocationFields({ location }: { location?: Location }) {
  return (
    <>
      <label>Código<input name="code" maxLength={50} defaultValue={location?.code} required /></label>
      <label>Nombre<input name="name" maxLength={200} defaultValue={location?.name} required /></label>
    </>
  );
}
