import { describe, expect, it } from "vitest";
import { absenceReason } from "./absence";
import { elements, minerals } from "./mineralData";

const reason = (symbol: string) => absenceReason(elements.find((element) => element.symbol === symbol)!);

describe("elements with no mineral", () => {
  it("gives a reason exactly when no record lists the element", () => {
    const listed = new Set(minerals.flatMap((mineral) => [...mineral.elements, ...(mineral.substitutes ?? [])]));
    for (const element of elements) expect(absenceReason(element) === null, element.symbol).toBe(listed.has(element.symbol));
  });

  it("separates noble gases, synthetic elements, natural traces, and minor rare earths", () => {
    expect(reason("Rn")).toContain("Noble gas");
    expect(reason("Og")).toContain("Synthetic");
    expect(reason("Am")).toContain("Synthetic");
    expect(reason("Pu")).toContain("Radioactive");
    expect(reason("Tc")).toContain("Radioactive");
    expect(reason("Eu")).toContain("rare-earth");
  });
});
