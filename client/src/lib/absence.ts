import { minerals, type ElementData } from "./mineralData";

const represented = new Set(minerals.flatMap((mineral) => [...mineral.elements, ...(mineral.substitutes ?? [])]));
const nobleGases = new Set(["He", "Ne", "Ar", "Kr", "Xe", "Rn"]);
/** Radioactive elements that occur in nature only as traces. Every element after plutonium is made artificially. */
const naturalTraces = new Set(["Tc", "Pm", "Po", "At", "Fr", "Ra", "Ac", "Pa", "Np", "Pu"]);
/** Rare earths with no approved mineral in which they are the main one (IMA list, November 2026). */
const neverDominant = new Set(["Pr", "Eu", "Tb", "Dy", "Ho", "Er", "Tm", "Lu"]);

/** Why an element has no mineral in the atlas, or null when it has at least one. */
export function absenceReason({ symbol, number }: Pick<ElementData, "symbol" | "number">): string | null {
  if (represented.has(symbol)) return null;
  if (nobleGases.has(symbol)) return "Noble gas. Forms no minerals.";
  if (number > 94) return "Synthetic. No natural minerals.";
  if (naturalTraces.has(symbol)) return "Radioactive. Only traces occur in nature.";
  if (neverDominant.has(symbol)) return "Found only as a minor part of other rare-earth minerals.";
  return "No mineral in this set yet.";
}
