/** Reference data loaded after the table, so the first view stays light. */

export type Source = { name: string; url: string };

export type ElementFacts = {
  atomicWeight: string | null;
  configuration: string | null;
  meltingC: number | null;
  boilingC: number | null;
  /** g/cm³ */
  density: number | null;
  electronegativity: number | null;
  crustPpm: number | null;
  stateAt20C: "solid" | "liquid" | "gas" | null;
  discovered: string | null;
  discoveredBy: string | null;
  uses: string | null;
  mainOre: string | null;
  sources: Source[];
};

export type MineralDetails = {
  /** g/cm³ */
  density: [number, number] | null;
  densityBasis: "measured" | "calculated" | null;
  luster: string | null;
  streak: string | null;
  cleavage: string | null;
  transparency: string | null;
  forms: string | null;
  uses: string | null;
  usesSource: string | null;
  foundWith: string[];
  nameOrigin: string | null;
  sources: Source[];
};

export type NetworkData = {
  list: string;
  url: string;
  species: number;
  elements: Record<string, number>;
  /** Species holding both elements, keyed "Fe-S" with symbols in alphabetical order. */
  pairs: Record<string, number>;
  examples: Record<string, string[]>;
};

export type AtlasData = {
  facts: Record<string, ElementFacts>;
  details: Record<string, MineralDetails>;
  network: NetworkData;
};

let pending: Promise<AtlasData> | null = null;

export function loadAtlasData(): Promise<AtlasData> {
  pending ??= Promise.all([
    import("@/data/element-facts.json"),
    import("@/data/mineral-details.json"),
    import("@/data/network.json"),
  ]).then(([facts, details, network]) => ({
    facts: facts.default as unknown as Record<string, ElementFacts>,
    details: details.default as unknown as Record<string, MineralDetails>,
    network: network.default as unknown as NetworkData,
  })).catch((error) => {
    pending = null; // Let a later visit try again after a dropped connection.
    throw error;
  });
  return pending;
}
