import type { ReactNode } from "react";

/** Rows with no value are left out rather than shown as blanks. */
export function FactList({ items, wide = false }: { items: Array<[string, ReactNode]>; wide?: boolean }) {
  const known = items.filter(([, value]) => value !== null && value !== undefined && value !== "");
  if (!known.length) return null;
  return (
    <dl className={wide ? "fact-list wide" : "fact-list"}>
      {known.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
  );
}
