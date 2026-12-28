import { describe, expect, it } from "vitest";
import { familyMeta, matchesHardnessBand, minerals, type HardnessBand } from "./mineralData";

describe("mineral family taxonomy", () => {
  it("keeps the reviewed oxysalt navigation records and their sources", () => {
    const oxysalts = minerals.filter((mineral) => mineral.family === "oxysalt");

    expect(oxysalts.map((mineral) => mineral.id)).toEqual([
      "scheelite",
      "columbite",
      "powellite",
      "wolframite",
      "tantalite",
      "pyrochlore",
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

  it("maps pyrite at Navajún (41°57′50″N 2°05′55″W)", () => {
    const { lat, lng } = byId("pyrite").coordinates!;
    expect(lat).toBeCloseTo(41.964, 2);
    expect(lng).toBeCloseTo(-2.099, 2);
  });

  it("calls beryl and corundum species, not families", () => {
    expect(byId("beryl").note).toContain("species");
    expect(byId("corundum").note).toContain("species");
  });

  it("has no source link to the retired RRUFF specimen addresses", () => {
    expect(minerals.filter((mineral) => mineral.sourceUrl?.includes("rruff.info")).map((mineral) => mineral.id)).toEqual([]);
  });
});

describe("hardness bands", () => {
  const bands: HardnessBand[] = ["soft", "moderate", "hard", "very-hard"];
  const matching = (band: HardnessBand) =>
    minerals.filter((mineral) => matchesHardnessBand(mineral.hardness, band)).map((mineral) => mineral.id);

  it("keeps galena (Mohs 2.5–2.75) soft and out of the 3–5 band", () => {
    const galena = minerals.find((mineral) => mineral.id === "galena")!;
    expect(galena.hardness).toEqual([2.5, 2.75]);
    expect(galena.hardnessBand).toBe("soft");
    expect(matchesHardnessBand(galena.hardness, "soft")).toBe(true);
    expect(matchesHardnessBand(galena.hardness, "moderate")).toBe(false);
  });

  it("matches a range against every band it reaches", () => {
    expect(matchesHardnessBand([2.5, 3], "soft")).toBe(true);
    expect(matchesHardnessBand([2.5, 3], "moderate")).toBe(true);
    expect(matchesHardnessBand([2.5, 3], "hard")).toBe(false);
    expect(matchesHardnessBand([5, 6], "moderate")).toBe(true);
    expect(matchesHardnessBand([5, 6], "hard")).toBe(true);
    expect(matchesHardnessBand([6.5, 7.5], "hard")).toBe(true);
    expect(matchesHardnessBand([6.5, 7.5], "very-hard")).toBe(true);
    expect(matchesHardnessBand([3, 3], "soft")).toBe(false);
    expect(matchesHardnessBand([10, 10], "very-hard")).toBe(true);
  });

  it("places every record in at least one band, including its own", () => {
    for (const mineral of minerals) {
      if (!mineral.hardness || !mineral.hardnessBand) continue;
      expect(matchesHardnessBand(mineral.hardness, mineral.hardnessBand), mineral.id).toBe(true);
      expect(bands.filter((band) => matchesHardnessBand(mineral.hardness, band)).length, mineral.id).toBeGreaterThan(0);
    }
  });

  it("returns the range-spanning records under both neighbouring bands", () => {
    expect(matching("soft")).toEqual(expect.arrayContaining(["galena", "gold", "copper", "silver", "chrysotile", "cryolite", "anglesite", "lepidolite", "clausthalite", "calaverite"]));
    expect(matching("moderate")).toEqual(expect.arrayContaining(["gold", "ilmenite", "turquoise", "uraninite", "monazite"]));
    expect(matching("moderate")).not.toContain("galena");
    expect(matching("hard")).toEqual(expect.arrayContaining(["ilmenite", "garnet", "tourmaline"]));
    expect(matching("very-hard")).toEqual(expect.arrayContaining(["garnet", "tourmaline", "diamond"]));
  });
});

describe("records that fill element gaps", () => {
  it.each([["V", "vanadinite"], ["Rh", "hollingworthite"], ["Yb", "xenotime-yb"], ["La", "monazite-la"], ["Nd", "monazite-nd"], ["Sm", "monazite-sm"]])(
    "%s is a required element of %s", (symbol, id) => {
      expect(minerals.find((mineral) => mineral.id === id)?.elements).toContain(symbol);
    },
  );

  it("leaves an unpublished hardness unknown and out of every band", () => {
    const unknown = minerals.filter((mineral) => mineral.hardness === null);
    expect(unknown.map((mineral) => mineral.id).sort()).toEqual(["erlichmanite", "indite", "irarsite", "monazite-sm", "otavite", "rheniite", "rubicline", "stibiopalladinite", "xenotime-yb"]);
    for (const { hardness, hardnessBand } of unknown) {
      expect(hardnessBand).toBeNull();
      expect((["soft", "moderate", "hard", "very-hard"] as const).some((band) => matchesHardnessBand(hardness, band))).toBe(false);
    }
  });
});

it("lists the elements that still have a single mineral", () => {
  const counts = new Map<string, number>();
  for (const mineral of minerals) for (const symbol of mineral.elements) counts.set(symbol, (counts.get(symbol) ?? 0) + 1);
  const single = Array.from(counts).filter(([, count]) => count === 1).map(([symbol]) => symbol).sort();
  expect(single).toEqual(["Br", "Ce", "Cs", "Hf", "La", "Nd", "Rb", "Re", "Rh", "Sm", "Ta", "Y", "Yb"]);
});
