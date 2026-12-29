/**
 * Counts how many valid mineral species contain each element and each pair of
 * elements, from the text of the IMA list of minerals.
 *
 *   pdftotext -layout ima.pdf ima.txt
 *   pnpm exec tsx scripts/build-network.ts ima.txt network.json --atlas client/src/lib/mineralData.ts
 *
 * Options
 *   --atlas <file>   names to prefer as examples: a JSON array of records with a
 *                    "name", or a module that exports `minerals`. Repeatable.
 *   --report <file>  every parsed species with its elements, plus all problems.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const LIST_NAME = "IMA list of minerals, November 2026";
export const LIST_URL = "https://cnmnc.units.it/files/editor/IMA_Master_List_(2026-11).pdf";
export const EXAMPLES_PER_PAIR = 6;

/** Status codes counted. "A?" is printed on a few rows but not in the legend. */
export const KEPT_STATUSES = new Set(["A", "A?", "G", "Rd", "Rn"]);

const ELEMENTS = new Set(
  (
    "H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr " +
    "Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu " +
    "Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U"
  ).split(" "),
);

/** Placeholders for "any rare earth": they name no single element, so none is counted. */
const PLACEHOLDERS = ["REE", "Ln"];

export type Entry = { name: string; formula: string; status: string; year: string; line: number };
export type FormulaResult = { elements: string[]; unknown: string[]; placeholders: string[] };
export type Species = Entry & FormulaResult;
export type Problem = { line: number; text: string; reason: string };

/** Cyrillic capitals that look like Latin ones. A few formulas were typed with them. */
const LOOKALIKES: Record<string, string> = { "А": "A", "В": "B", "К": "K", "М": "M", "Н": "H", "О": "O", "Р": "P", "С": "C", "Т": "T" };

/** Elements named in a formula, in alphabetical order. */
export function parseFormula(source: string): FormulaResult {
  const formula = source.replace(/[АВКМНОРСТ]/g, (char) => LOOKALIKES[char]).replace(/\b(?:max|to)\b/g, " ");
  const found = new Set<string>();
  const placeholders = new Set<string>();
  const unknown: string[] = [];
  let i = 0;
  while (i < formula.length) {
    const placeholder = PLACEHOLDERS.find((token) => formula.startsWith(token, i));
    if (placeholder) {
      placeholders.add(placeholder);
      i += placeholder.length;
      continue;
    }
    const char = formula[i];
    if (/[A-Z]/.test(char)) {
      const two = formula.slice(i, i + 2);
      if (/^[A-Z][a-z]$/.test(two) && ELEMENTS.has(two)) {
        found.add(two);
        i += 2;
      } else if (ELEMENTS.has(char) && !/^[A-Z][a-mo-w]$/.test(two)) {
        // A following n, x, y or z is a subscript variable, as in P1+x or SixPy.
        found.add(char);
        i += 1;
      } else {
        unknown.push(two.trim());
        i += two.length;
      }
      continue;
    }
    // Digits, subscript variables, charges, brackets, vacancies, hydration dots
    // and range notes ("0 < x < 2", some of whose signs come out as private-use
    // glyphs) carry no element.
    if (!/[\d\sxyzn.,:;+\-–−()[\]{}☐□Σ⅓·∙⋅•*'~=<>≤≥≈?/\uE000-\uF8FF]/.test(char)) unknown.push(char);
    i += 1;
  }
  return { elements: [...found].sort(), unknown, placeholders: [...placeholders] };
}

/** True when every bracket closes in order. A cheap sign of a formula cut by wrapping. */
export function bracketsBalance(formula: string): boolean {
  const closing: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
  const stack: string[] = [];
  for (const char of formula) {
    if ("([{".includes(char)) stack.push(char);
    else if (closing[char] && stack.pop() !== closing[char]) return false;
  }
  return stack.length === 0;
}

const STATUS = String.raw`(A|G|Rd|Rn|Q|[A-Z][a-z]{0,2}\?|[A-Z]{1,2}\?)`;
const YEAR = String.raw`((?:1[4-9]|20)\d\d(?:\s?s\.p\.|-\d+[a-z]*|-xxx)?|\?)`;
const ROW = new RegExp(String.raw`^(.*?)\s${STATUS}\s+${YEAR}(?=\s|$)`);
/** A row whose year cell is blank: name, formula, status, then the country. */
const ROW_WITHOUT_YEAR = new RegExp(String.raw`^(\S+\s{2,}\S.*?)\s{2,}${STATUS}\s{2,}()\p{Lu}`, "u");
/** Raised charges that the text layer put on a line of their own. */
const LOOSE_CHARGES = /^[\s\d+\-–,]*$/;

/**
 * Splits the name cell from the formula cell. Names are one word, except for
 * polytype suffixes that the text layer splits ("Zincohögbomite-2N 6S") and "Baumhauerite II": read as part of
 * the formula, those would count as sulfur and iodine.
 */
const NAME = /^\S+?(?:-\([A-Z][a-z]? +\)|-\d+N'? '?\d+S(?=\s)| II(?=\s)|(?=\s|$))/;

/** Puts back a raised charge that left a gap in a name, as in "Pumpellyite-(Fe )". */
function restoreCharge(name: string, neighbours: string[]): string {
  const gap = / +\)$/.exec(name);
  if (!gap) return name;
  for (const line of neighbours) {
    const charge = /^( +)(\d[+-])(?= |$)/.exec(line);
    if (charge && Math.abs(charge[1].length - gap.index) <= 3) return `${name.slice(0, gap.index)}${charge[2]})`;
  }
  return name;
}

/**
 * Reads the table. Each row has one line that carries the status and year. A
 * long formula wraps to the lines directly above and below that line, whose
 * own formula cell is then empty.
 */
export function parseList(text: string): { entries: Entry[]; problems: Problem[] } {
  const lines = text.split(/\r?\n/).map((line) => line.replace(/\f/g, ""));
  const footnote = lines.findIndex((line) => line.startsWith("All cells modified after"));
  if (footnote >= 0) lines.length = footnote;
  const header = lines.findIndex((line) => /^Name\s+CNMMN\/CNMNC approved formula/.test(line));
  const entries: Entry[] = [];
  const problems: Problem[] = [];
  /** The heading takes two lines. */
  const first = header + 2;
  if (header < 0) return { entries, problems: [{ line: 0, text: "", reason: "table header not found" }] };

  type Anchor = { index: number; head: string; status: string; year: string; column: number };
  const anchors: Anchor[] = [];
  for (let index = first; index < lines.length; index += 1) {
    const line = lines[index];
    const match = ROW.exec(line) ?? ROW_WITHOUT_YEAR.exec(line);
    if (match) anchors.push({ index, head: match[1].trimEnd(), status: match[2], year: match[3], column: match[1].length });
  }

  const used = new Set(anchors.map((anchor) => anchor.index));
  /** The name and formula cells of a line that is not a row line. */
  const fragment = (index: number, column: number): string => {
    if (index < first || index >= lines.length || used.has(index)) return "";
    const line = lines[index];
    let end = column;
    if (/\S/.test(line[column - 1] ?? " ") && /\S/.test(line[column] ?? " ")) {
      // A word crosses the column edge: a centred country name is left out, a long formula is kept whole.
      const start = line.lastIndexOf(" ", column) + 1;
      const word = /^\S+/.exec(line.slice(start))?.[0] ?? "";
      end = /^\p{L}+$/u.test(word) ? start : start + word.length;
    }
    const cell = line.slice(0, end).trimEnd();
    return LOOSE_CHARGES.test(cell) ? "" : cell;
  };

  for (const anchor of anchors) {
    let { head } = anchor;
    const taken: number[] = [];
    const take = (index: number) => {
      const cell = fragment(index, anchor.column);
      if (cell) taken.push(index);
      return cell;
    };
    if (!head) {
      // Raised charges pushed the row apart: name and formula sit just above.
      head = take(anchor.index - 1) || take(anchor.index - 2);
    }
    const printedName = NAME.exec(head)?.[0] ?? "";
    let formula = head.slice(printedName.length).trim();
    const name = restoreCharge(printedName.replace(/(-\d+N'?) (?='?\d+S$)/, "$1"), [lines[anchor.index - 1] ?? "", lines[anchor.index + 1] ?? ""]);
    if (name && !formula) formula = `${take(anchor.index - 1).trim()} ${take(anchor.index + 1).trim()}`.trim();
    taken.forEach((index) => used.add(index));
    if (!name || !formula) {
      problems.push({ line: anchor.index + 1, text: lines[anchor.index].trim(), reason: name ? "no formula" : "no name" });
      continue;
    }
    entries.push({ name, formula, status: anchor.status, year: anchor.year, line: anchor.index + 1 });
  }

  // Anything left in the name and formula columns was not read.
  for (let index = first; index < lines.length; index += 1) {
    if (used.has(index)) continue;
    const near = anchors.reduce<Anchor | undefined>(
      (best, anchor) => (!best || Math.abs(anchor.index - index) < Math.abs(best.index - index) ? anchor : best),
      undefined,
    );
    const cell = near ? fragment(index, near.column) : lines[index];
    if (cell.trim()) problems.push({ line: index + 1, text: cell.trim(), reason: "text not attached to a row" });
  }
  return { entries, problems };
}

/** Names used by the atlas that the IMA list spells differently. */
export function listName(name: string): string {
  const native = /^Native (.)(.*)$/.exec(name);
  const plain = native ? native[1].toUpperCase() + native[2] : name;
  return { Sulfur: "Sulphur", Barite: "Baryte", Lorandite: "Lorándite" }[plain] ?? plain;
}

/** Up to three elements, no mixed sites, no variable amounts, and short. */
export function isSimpleFormula(formula: string, elements: string[]): boolean {
  return elements.length <= 3 && formula.length <= 12 && !/[,☐xyzn\s]/.test(formula.replace(/[A-Z][a-z]/g, "E"));
}

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
/** Alphabetical order that ignores accents and does not depend on the locale. */
const sortKey = (name: string) => name.normalize("NFD").replace(/\p{M}/gu, "").replace(/ø/gi, "o").toLowerCase();

export function buildNetwork(species: Species[], wellKnown: Iterable<string> = []) {
  const known = new Set([...wellKnown].map(listName));
  const rank = (item: Species) => (known.has(item.name) ? 0 : isSimpleFormula(item.formula, item.elements) ? 1 : 2);
  const ordered = species
    .map((item) => ({ item, rank: rank(item), key: sortKey(item.name) }))
    .sort((a, b) => a.rank - b.rank || a.item.elements.length - b.item.elements.length || compare(a.key, b.key) || compare(a.item.name, b.item.name))
    .map(({ item }) => item);

  const elements = new Map<string, number>();
  const pairs = new Map<string, number>();
  const examples = new Map<string, string[]>();
  for (const item of ordered) {
    item.elements.forEach((first, index) => {
      elements.set(first, (elements.get(first) ?? 0) + 1);
      for (const second of item.elements.slice(index + 1)) {
        const pair = `${first}-${second}`;
        pairs.set(pair, (pairs.get(pair) ?? 0) + 1);
        const names = examples.get(pair) ?? [];
        if (names.length < EXAMPLES_PER_PAIR) examples.set(pair, [...names, item.name]);
      }
    });
  }
  const sorted = <T>(map: Map<string, T>) => Object.fromEntries([...map].sort(([a], [b]) => compare(a, b)));
  return {
    list: LIST_NAME,
    url: LIST_URL,
    species: species.length,
    elements: sorted(elements),
    pairs: sorted(pairs),
    examples: sorted(examples),
  };
}

export function readSpecies(text: string) {
  const { entries, problems } = parseList(text);
  const all: Species[] = entries.map((entry) => ({ ...entry, ...parseFormula(entry.formula) }));
  const kept = all.filter((item) => KEPT_STATUSES.has(item.status));
  for (const item of all) {
    const flag = (reason: string) => problems.push({ line: item.line, text: `${item.name}: ${item.formula}`, reason });
    if (item.unknown.length) flag(`unknown token ${item.unknown.join(" ")}`);
    if (!item.elements.length) flag("no element found");
    if (!bracketsBalance(item.formula)) flag("brackets do not balance");
  }
  const seen = new Set<string>();
  for (const item of all) {
    if (seen.has(item.name)) problems.push({ line: item.line, text: item.name, reason: "name appears twice" });
    seen.add(item.name);
  }
  /** The introduction states how many species the list holds. */
  const stated = Number(/information on the (\d+)\s+currently valid species/.exec(text)?.[1] ?? NaN);
  return { all, kept, problems, stated };
}

async function atlasNames(path: string): Promise<string[]> {
  const records: { name: string }[] = path.endsWith(".json")
    ? JSON.parse(readFileSync(path, "utf8"))
    : (await import(pathToFileURL(resolve(path)).href)).minerals;
  return records.map((record) => record.name);
}

async function main(args: string[]) {
  const files: string[] = [];
  const atlas: string[] = [];
  let report = "";
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "--atlas") atlas.push(args[(i += 1)]);
    else if (args[i] === "--report") report = args[(i += 1)];
    else files.push(args[i]);
  }
  const [input, output] = files;
  if (!input || !output) throw new Error("usage: scripts/build-network.ts <list.txt> <network.json> [--atlas <file>] [--report <file>]");

  const { all, kept, problems, stated } = readSpecies(readFileSync(input, "utf8"));
  const names = (await Promise.all(atlas.map(atlasNames))).flat();
  const network = buildNetwork(kept, names);
  writeFileSync(output, `${JSON.stringify(network)}\n`);
  if (report) writeFileSync(report, `${JSON.stringify({ all, problems }, null, 1)}\n`);

  const statuses: Record<string, number> = {};
  for (const item of all) statuses[item.status] = (statuses[item.status] ?? 0) + 1;
  const listed = new Set(all.map((item) => item.name));
  console.log(JSON.stringify({
    rows: all.length,
    stated,
    statuses,
    kept: kept.length,
    elements: Object.keys(network.elements).length,
    pairs: Object.keys(network.pairs).length,
    placeholderRows: kept.filter((item) => item.placeholders.length).length,
    atlasNamesNotListed: names.filter((name) => !listed.has(listName(name))),
    problems,
  }, null, 2));
  if (all.length !== stated) {
    console.error(`Read ${all.length} rows but the list states ${stated}.`);
    process.exitCode = 1;
  }
}

if (/build-network\.ts$/.test(process.argv[1] ?? "")) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
