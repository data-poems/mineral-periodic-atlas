import { describe, expect, it } from "vitest";
import elementFacts from "../data/element-facts.json";
import mineralDetails from "../data/mineral-details.json";
import { elements, minerals } from "./mineralData";

const BRITISH = /alumini[u]m|caesium|sulph|jewellery|colour|grey|centre|metre|fibre|lustre|vapour|neighbour|harbour|mould|plough|artefact|catalogue|licence/i;

/** Text shown on the page. Web addresses and the titles of cited pages keep their own spelling. */
function shownText(value: unknown, key = ""): string[] {
  if (typeof value === "string") return /url|source|sources|image$|imageCredit|imageOrigin/i.test(key) ? [] : [value];
  if (Array.isArray(value)) return value.flatMap((item) => shownText(item, key));
  if (value && typeof value === "object") return Object.entries(value).flatMap(([name, item]) => /sources/i.test(name) ? [] : shownText(item, name));
  return [];
}

describe("spelling", () => {
  it("uses American English in the table, records and details", () => {
    const text = [elements, minerals, elementFacts, mineralDetails].flatMap((data) => shownText(data));
    expect(text.length).toBeGreaterThan(1000);
    expect(text.filter((line) => BRITISH.test(line))).toEqual([]);
  });
});
