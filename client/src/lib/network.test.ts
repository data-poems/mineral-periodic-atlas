import { describe, expect, it } from "vitest";
import type { NetworkData } from "./atlasData";
import { configurationParts, formatAbundance, formatElementDensity, formatRange, formatTemperature } from "./format";
import { lineWidthFor, pairKey, partnersOf, tintFor } from "./network";

const network: NetworkData = {
  list: "sample", url: "", species: 4,
  elements: { Fe: 4, O: 2, S: 3, Xe: 0 },
  pairs: { "Fe-O": 1, "Fe-S": 3 },
  examples: { "Fe-S": ["Pyrite"] },
};

describe("network partners", () => {
  it("keys a pair the same way in either order", () => {
    expect(pairKey("S", "Fe")).toBe("Fe-S");
    expect(pairKey("Fe", "S")).toBe("Fe-S");
  });
  it("draws thicker lines for larger shares, within bounds", () => {
    expect(lineWidthFor(0)).toBe(1.25);
    expect(lineWidthFor(0.8)).toBeGreaterThan(lineWidthFor(0.3));
    expect(lineWidthFor(2)).toBe(5);
  });
  it("lists partners strongest first with their share", () => {
    expect(partnersOf(network, "Fe")).toEqual([
      { symbol: "S", count: 3, share: 0.75, examples: ["Pyrite"] },
      { symbol: "O", count: 1, share: 0.25, examples: [] },
    ]);
    expect(partnersOf(network, "O")[0]).toMatchObject({ symbol: "Fe", share: 0.5 });
  });
  it("returns nothing for an element with no species", () => {
    expect(partnersOf(network, "Xe")).toEqual([]);
    expect(partnersOf(network, "Nope")).toEqual([]);
  });
  it("tints a stronger partner more, inside fixed limits", () => {
    expect(tintFor(0)).toBe(8);
    expect(tintFor(1)).toBe(60);
    expect(tintFor(0.5)).toBeGreaterThan(tintFor(0.1));
  });
});

describe("display formats", () => {
  it("formats temperatures, ranges and abundance", () => {
    expect(formatTemperature(-38.8)).toBe("−39 °C");
    expect(formatTemperature(null)).toBeNull();
    expect(formatRange([4, 4], "g/cm³")).toBe("4 g/cm³");
    expect(formatRange([4.9, 5.2], "g/cm³")).toBe("4.9–5.2 g/cm³");
    expect(formatAbundance(56300)).toBe("5.63%");
    expect(formatElementDensity(0.00008988, "gas")).toBe("0.0899 g/L");
    expect(formatElementDensity(7.874, "solid")).toBe("7.874 g/cm³");
    expect(formatAbundance(0.004)).toBe("0.004 ppm");
  });
  it("splits electron counts from shells", () => {
    expect(configurationParts("[Ar] 3d10 4s1")).toEqual([
      { shell: "[Ar]", electrons: "" }, { shell: "3d", electrons: "10" }, { shell: "4s", electrons: "1" },
    ]);
  });
});
