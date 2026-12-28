import { describe, expect, it } from "vitest";
import { minerals } from "./mineralData";
import { matchesMineralFilters, mineralIsReachable } from "./mineralFilters";

const byId = (id: string) => minerals.find((mineral) => mineral.id === id);
const none = { family: "all", hardness: "all", crystal: "all", color: "all" };

describe("mineral filters", () => {
  it("passes every record when nothing is filtered", () => {
    expect(minerals.every((mineral) => matchesMineralFilters(mineral, none))).toBe(true);
  });

  it("combines family and property filters", () => {
    const quartz = byId("quartz")!;
    expect(matchesMineralFilters(quartz, { ...none, family: "silicate", crystal: "trigonal" })).toBe(true);
    expect(matchesMineralFilters(quartz, { ...none, family: "oxide" })).toBe(false);
    expect(matchesMineralFilters(quartz, { ...none, hardness: "soft" })).toBe(false);
    expect(matchesMineralFilters(quartz, { ...none, color: "blue" })).toBe(false);
  });
});

describe("selected mineral reachability", () => {
  it("accepts a mineral listed for the element, required or variable", () => {
    expect(mineralIsReachable(byId("pyrite"), "Fe", none)).toBe(true);
    expect(mineralIsReachable(byId("olivine"), "Fe", none)).toBe(true);
  });

  it("rejects a mineral the element does not list, a filtered-out one, and an unknown one", () => {
    expect(mineralIsReachable(byId("quartz"), "Fe", none)).toBe(false);
    expect(mineralIsReachable(byId("pyrite"), "Fe", { ...none, family: "oxide" })).toBe(false);
    expect(mineralIsReachable(undefined, "Fe", none)).toBe(false);
  });
});
