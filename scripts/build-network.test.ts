import { describe, expect, it } from "vitest";
import {
  bracketsBalance,
  buildNetwork,
  isSimpleFormula,
  listName,
  parseFormula,
  parseList,
  readSpecies,
  type Species,
} from "./build-network";

const elementsOf = (formula: string) => parseFormula(formula).elements.join(" ");

describe("parseFormula", () => {
  it.each([
    ["FeS2", "Fe S"],
    ["K(UO2)(AsO4)·3H2O", "As H K O U"],
    ["CoCO3", "C Co O"],
    ["Co(SO4)(H2O)6", "Co H O S"],
    ["CaSn (OH)6", "Ca H O Sn"],
    ["C24H12", "C H"],
    ["Cu(C2O4)·nH2O", "C Cu H O"],
    ["(NH4,K,Pb,Na)9Fe2+4(SO4)5Cl8", "Cl Fe H K N Na O Pb S"],
    ["Bi3+2Te6+O6·n H2O   (0 < n < 2/3)", "Bi H O Te"],
    ["[Pb4O1.5(OH)2.5(H2O)]2[Cu+5(S2O3)4(S2O2OH)2 (H2O)]·2H2O", "Cu H O Pb S"],
    ["Mg12(V5+,Mo6+,W 6+)1.33O6{[BO3]6-x(PO4)xF2-x} (x < 1)", "B F Mg Mo O P V W"],
    ["(Na,☐)12(☐,Na)12Sr12Zr14(Si3O9)10", "Na O Si Sr Zr"],
  ])("reads %s", (formula, expected) => {
    expect(elementsOf(formula)).toBe(expected);
    expect(parseFormula(formula).unknown).toEqual([]);
  });

  it("treats n, x, y and z after a symbol as amounts unless they complete one", () => {
    expect(elementsOf("Ti10SixPy    [x > y , 6 ≤ (x + y ) ≤ 7]")).toBe("P Si Ti");
    expect(elementsOf("AgzTl8-x-zPb4+2xSb40-x-yAsyS68")).toBe("Ag As Pb S Sb Tl");
    expect(elementsOf("Pd3Sn")).toBe("Pd Sn");
    expect(elementsOf("Zn(MnO2)")).toBe("Mn O Zn");
  });

  it("names no element for a rare-earth placeholder", () => {
    const result = parseFormula("(Y,REE ,Ca)2(B,Be)2(SiO4)2(OH,O)2");
    expect(result.elements).toEqual(["B", "Be", "Ca", "H", "O", "Si", "Y"]);
    expect(result.placeholders).toEqual(["REE"]);
  });

  it("reads Cyrillic lookalike letters", () => {
    expect(elementsOf("(Na,\u0421a,Ce)2Nb2O6(\u041E\u041D)")).toBe("Ca Ce H Na Nb O");
  });

  it("reports symbols it does not know", () => {
    expect(parseFormula("Xq2O").unknown).toEqual(["Xq"]);
    expect(parseFormula("Fe$").unknown).toEqual(["$"]);
  });
});

it("checks bracket order", () => {
  expect(bracketsBalance("Ca[Si(OH)]")).toBe(true);
  expect(bracketsBalance("Ca[Si(OH])")).toBe(false);
  expect(bracketsBalance("Ca[Si")).toBe(false);
});

const LIST = `The list includes selected information on the 10
currently valid species.  A   1990
                                                             IMA IMA No. /
Name                CNMMN/CNMNC approved formula                 Country              First reference
                                                           Status Year
Pyrite              FeS2                                    G       ?      unknown    original paper?
                                                                                      Zapiski
Hongshiite          PtCu                                    A    1988-xxx ? China     Acta 2 (1974), 202
Cryptomelane        K(Mn4+7Mn3+)O16                         A              USA        American 27 (1942), 607
\fCuprostibite        Cu2(Sb,Tl)                              A?     1969    Greenland  Notes
Baumhauerite II     Pb3As4S9                                Q      1959    Switzerland Natur 46
Zincohögbomite-2N 6S   (Zn,Al)7(Al,Fe3+,Ti,Mg)16O31(OH)     Rn   2001 s.p. Italy      Notes
                    Fe3+3(OH)(H2O)2(SO4)(Te4+O3)3[Te4+O(OH)2]          Long reference
Tamboite                                                    A    2016-059 Chile       Notes
                    (H2O)3                                             (2019), 1
                  3+           3+
Pumpellyite-(Fe )   Ca2(Fe Al2)(Si2O7)(SiO4)(OH,O)2(H2O)    Rn   1973 s.p. Italy      Notes
Bounahasite         Cu Cu2+2(OH)3Cl2
                      +
                                                            A    2021-114 Morocco     Notes 87 (2023), 218
                                                          Democratic
Moreauite           Al3(UO2)(PO4)3(OH)2·13H2O               A    1984-010             Notes
                                                          Republic
All cells modified after the preceding release are highlighted in yellow
`;

describe("parseList", () => {
  const { entries, problems } = parseList(LIST);
  const find = (name: string) => entries.find((entry) => entry.name === name);

  it("reads every row and leaves nothing over", () => {
    expect(problems).toEqual([]);
    expect(entries.map((entry) => entry.name)).toEqual([
      "Pyrite", "Hongshiite", "Cryptomelane", "Cuprostibite", "Baumhauerite II",
      "Zincohögbomite-2N6S", "Tamboite", "Pumpellyite-(Fe3+)", "Bounahasite", "Moreauite",
    ]);
  });

  it("joins a wrapped formula, even one wider than its column", () => {
    expect(find("Tamboite")?.formula).toBe("Fe3+3(OH)(H2O)2(SO4)(Te4+O3)3[Te4+O(OH)2] (H2O)3");
  });

  it("finds the name and formula above a row pushed down by a raised charge", () => {
    expect(find("Bounahasite")).toMatchObject({ formula: "Cu Cu2+2(OH)3Cl2", status: "A", year: "2021-114" });
  });

  it("keeps polytype suffixes out of the formula", () => {
    expect(elementsOf(find("Zincohögbomite-2N6S")!.formula)).toBe("Al Fe H Mg O Ti Zn");
    expect(elementsOf(find("Baumhauerite II")!.formula)).toBe("As Pb S");
  });

  it("drops questionable rows and checks the stated total", () => {
    const { all, kept, stated } = readSpecies(LIST);
    expect([all.length, kept.length, stated]).toEqual([10, 9, 10]);
    expect(kept.some((item) => item.name === "Baumhauerite II")).toBe(false);
  });

  it("reports a missing table", () => {
    expect(parseList("nothing here").problems).toHaveLength(1);
  });
});

describe("buildNetwork", () => {
  const species = (name: string, formula: string): Species => ({
    name, formula, status: "A", year: "2000", line: 1, ...parseFormula(formula),
  });
  const items = [
    species("Zebraite", "FeS2"), species("Ångströmite", "FeS"), species("Mixedite", "(Fe,Ni)S"),
    species("Pyrite", "FeS2"), species("Aaite", "Fe2Cu3(AsS4)2(OH)"), species("Gold", "Au"),
  ];
  const network = buildNetwork(items, ["Pyrite", "Native gold"]);

  it("counts each species once per element and per pair", () => {
    expect(network.species).toBe(6);
    expect(network.elements).toMatchObject({ Au: 1, Fe: 5, Ni: 1, S: 5 });
    expect(network.pairs).toMatchObject({ "Fe-S": 5, "Fe-Ni": 1, "Ni-S": 1 });
    expect(Object.keys(network.pairs).every((pair) => pair.split("-")[0] < pair.split("-")[1])).toBe(true);
  });

  it("lists known names, then species with the fewest elements", () => {
    expect(network.examples["Fe-S"]).toEqual(["Pyrite", "Ångströmite", "Zebraite", "Mixedite", "Aaite"]);
  });

  it("does not depend on input order", () => {
    expect(JSON.stringify(buildNetwork([...items].reverse(), ["Pyrite"]))).toBe(JSON.stringify(buildNetwork(items, ["Pyrite"])));
  });
});

it("maps atlas names to list names", () => {
  expect(["Native sulfur", "Native gold", "Barite", "Quartz"].map(listName)).toEqual(["Sulphur", "Gold", "Baryte", "Quartz"]);
});

it("knows a simple formula", () => {
  expect(isSimpleFormula("ZnS", ["S", "Zn"])).toBe(true);
  expect(isSimpleFormula("(Fe,Ni)S", ["Fe", "Ni", "S"])).toBe(false);
  expect(isSimpleFormula("Cu1-xAsx", ["As", "Cu"])).toBe(false);
});
