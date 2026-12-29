import type { NetworkData } from "./atlasData";

export type Partner = {
  symbol: string;
  /** Species holding both elements. */
  count: number;
  /** Share of the chosen element's species that also hold this partner, 0 to 1. */
  share: number;
  examples: string[];
};

export const pairKey = (a: string, b: string) => (a < b ? `${a}-${b}` : `${b}-${a}`);

/** Every element that shares a species with this one, strongest first. */
export function partnersOf(network: NetworkData, symbol: string): Partner[] {
  const total = network.elements[symbol] ?? 0;
  if (!total) return [];
  const partners: Partner[] = [];
  for (const other of Object.keys(network.elements)) {
    if (other === symbol) continue;
    const key = pairKey(symbol, other);
    const count = network.pairs[key] ?? 0;
    if (count) partners.push({ symbol: other, count, share: count / total, examples: network.examples[key] ?? [] });
  }
  return partners.sort((a, b) => b.count - a.count || a.symbol.localeCompare(b.symbol));
}

/** Cell tint for a share. The square root keeps rare partners visible beside oxygen. */
export const tintFor = (share: number) => Math.round((8 + 52 * Math.sqrt(Math.min(1, Math.max(0, share)))) * 10) / 10;
