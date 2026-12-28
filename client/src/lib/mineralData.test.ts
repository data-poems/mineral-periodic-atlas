import { describe, expect, it } from "vitest";
import { familyMeta, minerals } from "./mineralData";

describe("mineral family taxonomy", () => {
  it("keeps the reviewed oxysalt navigation records and their sources", () => {
    const oxysalts = minerals.filter((mineral) => mineral.family === "oxysalt");

    expect(oxysalts.map((mineral) => mineral.id)).toEqual([
      "scheelite",
      "columbite",
      "powellite",
      "wolframite",
      "tantalite",
    ]);
    expect(familyMeta.oxysalt.label).toBe("Oxysalts");
    expect(oxysalts.every((mineral) => mineral.sourceUrl)).toBe(true);
  });

  it("represents wolframite as a series between its two endmembers", () => {
    const wolframite = minerals.find((mineral) => mineral.id === "wolframite");

    expect(wolframite).toMatchObject({
      name: "Wolframite series",
      recordKind: "series",
      substitutes: ["Fe", "Mn"],
    });
  });
});

describe("reviewed property and source corrections", () => {
  const byId = (id: string) => {
    const mineral = minerals.find((item) => item.id === id);
    if (!mineral) throw new Error(`Missing mineral ${id}`);
    return mineral;
  };

  it("lists millerite (space group R3m) as trigonal, like the other rhombohedral records", () => {
    expect(byId("millerite").crystalSystem).toBe("trigonal");
    expect(byId("calcite").crystalSystem).toBe("trigonal");
  });

  it("links scheelite and powellite to their Handbook of Mineralogy sheets", () => {
    expect(byId("scheelite")).toMatchObject({
      sourceName: "Handbook of Mineralogy",
      sourceUrl: "https://www.handbookofmineralogy.org/pdfs/scheelite.pdf",
    });
    expect(byId("powellite")).toMatchObject({
      sourceName: "Handbook of Mineralogy",
      sourceUrl: "https://www.handbookofmineralogy.org/pdfs/powellite.pdf",
    });
  });

  it("has no source link to the retired RRUFF specimen addresses", () => {
    expect(minerals.filter((mineral) => mineral.sourceUrl?.includes("rruff.info")).map((mineral) => mineral.id)).toEqual([]);
  });
});
