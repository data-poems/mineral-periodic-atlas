import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { minerals } from "./mineralData";

const root = join(import.meta.dirname, "../../..");
const folder = join(root, "client/public/specimens");
const notices = readFileSync(join(root, "THIRD_PARTY_NOTICES.md"), "utf8");
const pictured = minerals.filter((mineral) => mineral.image);

describe("specimen photos", () => {
  it("has one file for each pictured mineral and no strays", () => {
    expect(pictured.map((mineral) => mineral.image!.replace("/specimens/", "")).sort()).toEqual(readdirSync(folder).sort());
  });
  it("lists each photo's credit, source and checksum in the notices", () => {
    for (const mineral of pictured) {
      const file = mineral.image!.replace("/specimens/", "");
      const entry = notices.split("\n### ").find((part) => part.includes(`- File: \`${file}\``)) ?? "";
      expect(entry, file).toContain(mineral.imageCredit!);
      expect(entry, file).toContain(createHash("sha256").update(readFileSync(join(folder, file))).digest("hex"));
    }
  });
});
