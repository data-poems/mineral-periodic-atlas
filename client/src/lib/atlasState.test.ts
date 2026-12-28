import { describe, expect, it } from "vitest";
import { parseAtlasQuery, serializeAtlasQuery, type AtlasQuery } from "./atlasState";

const valid = {
  elements: new Set(["Si", "O", "Pt", "As", "N"]),
  minerals: new Set(["sperrylite", "nitratine", "quartz"]),
};

const sample: AtlasQuery = {
  element: "Pt",
  mineral: "sperrylite",
  compare: ["Pt", "As"],
  family: "sulfide",
  hardness: "all",
  crystal: "cubic",
  color: "all",
  filtersOpen: true,
};

describe("atlas query state", () => {
  it("round-trips element, mineral, compare pair, and filters", () => {
    const search = serializeAtlasQuery(sample);
    expect(search).toContain("element=Pt");
    expect(search).toContain("mineral=sperrylite");
    expect(search).toContain("compare=Pt-As");
    expect(parseAtlasQuery(search, valid)).toEqual(sample);
  });

  it("writes nothing when no element is selected and nothing is filtered", () => {
    expect(
      serializeAtlasQuery({
        element: "",
        mineral: null,
        compare: null,
        family: "all",
        hardness: "all",
        crystal: "all",
        color: "all",
        filtersOpen: false,
      }),
    ).toBe("");
  });

  it("ignores unknown element and mineral ids", () => {
    const parsed = parseAtlasQuery("?element=Xx&mineral=unobtainium&compare=Si,O", valid);
    expect(parsed.element).toBe("");
    expect(parsed.mineral).toBeNull();
    expect(parsed.compare).toEqual(["Si", "O"]);
  });

  it("starts with no element and keeps a chosen one, silicon included", () => {
    expect(parseAtlasQuery("", valid).element).toBe("");
    expect(parseAtlasQuery("?element=Si", valid).element).toBe("Si");
    expect(serializeAtlasQuery({ ...sample, element: "Si", mineral: null, compare: null })).toContain("element=Si");
  });

  it("accepts only a pair of two different known elements for comparison", () => {
    expect(parseAtlasQuery("?compare=Pt-As", valid).compare).toEqual(["Pt", "As"]);
    expect(parseAtlasQuery("?compare=Si-Si", valid).compare).toBeNull();
    expect(parseAtlasQuery("?compare=Si-O-N", valid).compare).toBeNull();
    expect(parseAtlasQuery("?compare=Si", valid).compare).toBeNull();
    expect(parseAtlasQuery("?compare=Si-Xx", valid).compare).toBeNull();
  });
});
