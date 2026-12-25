import Link from "next/link";

export function ArchivedList({ items }: { items: { href: string; label: string }[] }) {
  if (items.length === 0) return null;
  return (
    <details>
      <summary className="cursor-pointer underline">Archivo ({items.length})</summary>
      <ul className="mt-3 flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.href}><Link href={item.href} className="underline">{item.label}</Link></li>
        ))}
      </ul>
    </details>
  );
}
