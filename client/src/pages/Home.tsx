import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  ChevronRight,
  GitCompareArrows,
  Info,
  MapPin,
  Maximize2,
  Minimize2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { ElementFactsPanel, PartnerList } from "@/components/ElementFactsPanel";
import { Formula } from "@/components/Formula";
import { FactList } from "@/components/FactList";
import LocalityMap from "@/components/LocalityMap";
import { loadAtlasData, type AtlasData, type MineralDetails } from "@/lib/atlasData";
import { parseAtlasQuery, serializeAtlasQuery, type AtlasQuery } from "@/lib/atlasState";
import {
  elements,
  familyMeta,
  minerals,
  type ColorGroup,
  type CrystalSystem,
  type HardnessBand,
  type MineralData,
  type MineralFamily,
} from "@/lib/mineralData";
import { absenceReason } from "@/lib/absence";
import { formatRange } from "@/lib/format";
import { lineWidthFor, partnersOf, tintFor, TOP_PARTNERS } from "@/lib/network";
import { matchesMineralFilters, mineralIsReachable } from "@/lib/mineralFilters";
import { connectionSymbols, distinctiveElement, listsMineralForElement, mineralCountLabel } from "@/lib/occupancy";
import { searchElements } from "@/lib/elementSearch";
import { publicUrl } from "@/lib/publicUrl";

const filters: Array<{ id: "all" | MineralFamily; label: string }> = [
  { id: "all", label: "All families" },
  { id: "silicate", label: "Silicates" },
  { id: "carbonate", label: "Carbonates" },
  { id: "sulfide", label: "Sulfides" },
  { id: "oxide", label: "Oxides" },
  { id: "halide", label: "Halides" },
  { id: "oxysalt", label: "Oxysalts (Mo/W/Nb/Ta)" },
  { id: "sulfate", label: "Sulfates" },
  { id: "nitrate", label: "Nitrates" },
  { id: "phosphate", label: "Phosphates" },
  { id: "native", label: "Native" },
];

const kindLabels = {
  metal: "Metal",
  metalloid: "Metalloid",
  nonmetal: "Nonmetal",
  lanthanide: "Lanthanide",
  actinide: "Actinide",
};

const familyColor = (family: MineralFamily) => familyMeta[family].color;

const hardnessOptions: Array<{ id: "all" | HardnessBand; label: string; detail: string }> = [
  { id: "all", label: "Any hardness", detail: "Mohs 1–10" },
  { id: "soft", label: "Soft", detail: "≤ 2.5" },
  { id: "moderate", label: "Moderate", detail: "3–5" },
  { id: "hard", label: "Hard", detail: "5.5–7" },
  { id: "very-hard", label: "Very hard", detail: "7.5–10" },
];
const crystalOptions: Array<"all" | CrystalSystem> = ["all", "cubic", "tetragonal", "orthorhombic", "hexagonal", "trigonal", "monoclinic", "triclinic"];
const colorOptions: Array<"all" | ColorGroup> = ["all", "light", "green", "blue", "warm", "dark", "metallic", "multicolor"];
const titleCase = (value: string) => value === "all" ? "Any" : value.replace("-", " ").replace(/^./, (letter) => letter.toUpperCase());
const hardnessLabel = (hardness: MineralData["hardness"]) => {
  if (!hardness) return "unknown";
  const [minimum, maximum] = hardness;
  return minimum === maximum ? `${minimum}` : `${minimum}–${maximum}`;
};
const atlasValidity = {
  elements: new Set(elements.map((element) => element.symbol)),
  minerals: new Set(minerals.map((mineral) => mineral.id)),
};
const initialChoice = <T extends string>(value: string, choices: readonly T[], fallback: T): T =>
  choices.includes(value as T) ? (value as T) : fallback;
const normalizeAtlasQuery = (query: AtlasQuery): AtlasQuery => {
  const next = {
    ...query,
    family: initialChoice(query.family, filters.map((item) => item.id), "all"),
    hardness: initialChoice(query.hardness, hardnessOptions.map((option) => option.id), "all"),
    crystal: initialChoice(query.crystal, crystalOptions, "all"),
    color: initialChoice(query.color, colorOptions, "all"),
  };
  // A link can name a mineral the chosen element or filters do not list; drop it so
  // the cards, the map, and the address agree.
  const selected = minerals.find((mineral) => mineral.id === next.mineral);
  // A link with a mineral and no element opens on an element of that mineral.
  if (selected && !next.element) next.element = distinctiveElement(selected, "Si");
  return mineralIsReachable(selected, next.element, next) ? next : { ...next, mineral: null };
};
const readAtlasQuery = () => normalizeAtlasQuery(parseAtlasQuery(window.location.search, atlasValidity));

function revealHorizontally(container: HTMLElement | null, item: HTMLElement | null) {
  if (!container || !item) return;
  const outer = container.getBoundingClientRect();
  const inner = item.getBoundingClientRect();
  if (inner.left < outer.left) container.scrollLeft += inner.left - outer.left;
  else if (inner.right > outer.right) container.scrollLeft += inner.right - outer.right;
}

function keepHorizontallyVisible(container: HTMLElement | null, item: HTMLElement | null) {
  if (!container || !item) return;
  let disposed = false;
  const update = () => { if (!disposed) revealHorizontally(container, item); };
  update();
  const observer = new ResizeObserver(update);
  observer.observe(container);
  observer.observe(item);
  void document.fonts.ready.then(update);
  return () => { disposed = true; observer.disconnect(); };
}

export default function Home() {
  const [initialQuery] = useState(readAtlasQuery);
  const [pinnedSymbol, setPinnedSymbol] = useState(initialQuery.element);
  const [hoveredSymbol, setHoveredSymbol] = useState<string | null>(null);
  const [family, setFamily] = useState<"all" | MineralFamily>(() => initialChoice(initialQuery.family, filters.map((item) => item.id), "all"));
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [hoveredMineral, setHoveredMineral] = useState<string | null>(null);
  const [pinnedMineral, setPinnedMineral] = useState<string | null>(initialQuery.mineral);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [uiError, setUiError] = useState<string | null>(null);
  const [compareMode, setCompareMode] = useState(() => initialQuery.compare !== null);
  const [compareSymbols, setCompareSymbols] = useState<[string, string]>(initialQuery.compare ?? ["Si", "O"]);
  const [compareSlot, setCompareSlot] = useState<0 | 1>(1);
  const [advancedOpen, setAdvancedOpen] = useState(initialQuery.filtersOpen);
  const [hardnessFilter, setHardnessFilter] = useState<"all" | HardnessBand>(() => initialChoice(initialQuery.hardness, hardnessOptions.map((option) => option.id), "all"));
  const [crystalFilter, setCrystalFilter] = useState<"all" | CrystalSystem>(() => initialChoice(initialQuery.crystal, crystalOptions, "all"));
  const [colorFilter, setColorFilter] = useState<"all" | ColorGroup>(() => initialChoice(initialQuery.color, colorOptions, "all"));
  const [atlasData, setAtlasData] = useState<AtlasData | null>(null);
  const [atlasDataFailed, setAtlasDataFailed] = useState(false);
  const [lineGeometry, setLineGeometry] = useState<Array<{ symbol: string; x1: number; y1: number; x2: number; y2: number; color: string; width: number }>>([]);

  const appRef = useRef<HTMLElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const familyStripRef = useRef<HTMLDivElement | null>(null);
  const tableScrollRef = useRef<HTMLDivElement | null>(null);
  const detailScrollRef = useRef<HTMLDivElement | null>(null);
  const elementRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const isInitialUrlSync = useRef(true);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const compareToggleRef = useRef<HTMLButtonElement | null>(null);

  useLayoutEffect(() => {
    return keepHorizontallyVisible(familyStripRef.current, familyStripRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]') ?? null);
  }, [family]);

  useLayoutEffect(() => {
    return keepHorizontallyVisible(tableScrollRef.current, elementRefs.current[pinnedSymbol] ?? null);
  }, [pinnedSymbol]);

  // A mineral chosen from the map or a link can sit below the fold of the panel.
  // This moves the panel only, never the page.
  useEffect(() => {
    const panel = detailScrollRef.current;
    const card = panel?.querySelector<HTMLElement>('.mineral-select[aria-pressed="true"]')?.closest<HTMLElement>(".mineral-card");
    if (!panel || !card || panel.scrollHeight <= panel.clientHeight) return;
    const outer = panel.getBoundingClientRect();
    const inner = card.getBoundingClientRect();
    if (inner.top < outer.top || inner.bottom > outer.bottom) panel.scrollTop += inner.top - outer.top;
  }, [atlasData, pinnedMineral, pinnedSymbol]);

  const activeSymbol = hoveredSymbol ?? pinnedSymbol;
  const activeElement = elements.find((item) => item.symbol === activeSymbol) ?? null;
  const activeMineralId = hoveredMineral ?? pinnedMineral;
  const compareA = elements.find((item) => item.symbol === compareSymbols[0]) ?? elements[13];
  const compareB = elements.find((item) => item.symbol === compareSymbols[1]) ?? elements[7];

  const filteredMinerals = useMemo(
    () => minerals.filter((mineral) => matchesMineralFilters(mineral, {
      family,
      hardness: hardnessFilter,
      crystal: crystalFilter,
      color: colorFilter,
    })),
    [family, hardnessFilter, crystalFilter, colorFilter],
  );

  const activeAdvancedFilters = [hardnessFilter, crystalFilter, colorFilter].filter((value) => value !== "all").length;
  const filteredLocalities = useMemo(
    () => filteredMinerals.filter((mineral) => mineral.coordinates && mineral.locality),
    [filteredMinerals],
  );

  const elementMinerals = useMemo(
    () => filteredMinerals.filter((mineral) => listsMineralForElement(mineral, activeSymbol)),
    [activeSymbol, filteredMinerals],
  );

  const { mineralCounts, variableCounts } = useMemo(() => {
    const required = new Map<string, number>();
    const variable = new Map<string, number>();
    for (const mineral of filteredMinerals) {
      for (const symbol of mineral.elements) {
        required.set(symbol, (required.get(symbol) ?? 0) + 1);
      }
      for (const symbol of mineral.substitutes ?? []) {
        variable.set(symbol, (variable.get(symbol) ?? 0) + 1);
      }
    }
    return { mineralCounts: required, variableCounts: variable };
  }, [filteredMinerals]);

  const comparison = useMemo(() => {
    const left = filteredMinerals.filter((mineral) => mineral.elements.includes(compareSymbols[0]));
    const right = filteredMinerals.filter((mineral) => mineral.elements.includes(compareSymbols[1]));
    const shared = left.filter((mineral) => mineral.elements.includes(compareSymbols[1]));
    const leftOnly = left.filter((mineral) => !mineral.elements.includes(compareSymbols[1]));
    const rightOnly = right.filter((mineral) => !mineral.elements.includes(compareSymbols[0]));
    return { left, right, shared, leftOnly, rightOnly };
  }, [compareSymbols, filteredMinerals]);

  const visibleMinerals = useMemo(() => {
    if (!activeMineralId) return elementMinerals;
    const focused = elementMinerals.find((mineral) => mineral.id === activeMineralId);
    return focused ? [focused] : elementMinerals;
  }, [activeMineralId, elementMinerals]);

  useEffect(() => {
    let current = true;
    loadAtlasData().then(
      (data) => { if (current) setAtlasData(data); },
      () => {
        if (!current) return;
        setAtlasDataFailed(true);
        setUiError("Element and mineral details did not load. Reload the page to try again.");
      },
    );
    return () => { current = false; };
  }, []);

  const partners = useMemo(
    () => atlasData ? partnersOf(atlasData.network, activeSymbol) : [],
    [activeSymbol, atlasData],
  );
  // The full species list has no families or traits, so a filter or a chosen mineral
  // falls back to the minerals in this atlas.
  const wholeList = !activeMineralId && !compareMode && family === "all" && !activeAdvancedFilters && !atlasDataFailed;
  const usesNetwork = wholeList && partners.length > 0;

  const connections = useMemo(() => {
    const links = new Map<string, { count: number; color: string; width: number; tint: number | null; line: boolean }>();
    if (usesNetwork) {
      // Up to 70 partners: every one is shaded, and only the strongest get a line.
      partners.forEach((partner, index) => links.set(partner.symbol, {
        count: partner.count, color: "#82dbc9", width: lineWidthFor(partner.share), tint: tintFor(partner.share), line: index < TOP_PARTNERS,
      }));
      return links;
    }
    connectionSymbols(visibleMinerals, activeSymbol, activeMineralId).forEach((link, symbol) => links.set(symbol, {
      count: link.count, color: familyColor(link.family), width: 1.2 + Math.min(link.count, 4) * 0.45, tint: null, line: true,
    }));
    return links;
  }, [activeMineralId, activeSymbol, partners, usesNetwork, visibleMinerals]);

  const dataIssues = useMemo(() => {
    const symbols = new Set(elements.map((item) => item.symbol));
    return minerals.flatMap((mineral) =>
      mineral.elements
        .filter((symbol) => !symbols.has(symbol))
        .map((symbol) => `${mineral.name} references unknown element ${symbol}`),
    );
  }, []);

  const searchMatches = useMemo(() => searchElements(elements, query), [query]);

  const chooseElement = (symbol: string) => {
    if (compareMode) {
      setCompareSymbols((current) => {
        // Choosing the element already in the other slot swaps the two.
        if (current[compareSlot === 0 ? 1 : 0] === symbol) return [current[1], current[0]];
        const next: [string, string] = [...current];
        next[compareSlot] = symbol;
        return next;
      });
      setCompareSlot((current) => current === 0 ? 1 : 0);
    }
    // Outside comparison, choosing the selected element again clears the selection.
    setPinnedSymbol(!compareMode && symbol === pinnedSymbol ? "" : symbol);
    setHoveredSymbol(null);
    setPinnedMineral(null);
    setHoveredMineral(null);
    setQuery("");
    setUiError(null);
  };

  const toggleCompareMode = () => {
    if (!compareMode) {
      setCompareSymbols([pinnedSymbol || "Si", pinnedSymbol === "O" ? "Si" : "O"]);
      setCompareSlot(1);
    }
    setCompareMode(!compareMode);
  };

  const clearAdvancedFilters = () => {
    setHardnessFilter("all");
    setCrystalFilter("all");
    setColorFilter("all");
    setPinnedMineral(null);
    setHoveredMineral(null);
  };

  const handleMapSelect = useCallback((mineral: MineralData) => {
    setPinnedSymbol((current) => distinctiveElement(mineral, current));
    setPinnedMineral(mineral.id);
    setHoveredSymbol(null);
    setHoveredMineral(null);
    setUiError(null);
  }, []);

  const handleMapHover = useCallback((id: string | null) => {
    setHoveredMineral(id);
  }, []);

  const applyAtlasQuery = useCallback((nextQuery: AtlasQuery) => {
    setPinnedSymbol(nextQuery.element);
    setPinnedMineral(nextQuery.mineral);
    setCompareMode(nextQuery.compare !== null);
    setCompareSymbols(nextQuery.compare ?? ["Si", "O"]);
    setCompareSlot(1);
    setFamily(initialChoice(nextQuery.family, filters.map((item) => item.id), "all"));
    setHardnessFilter(initialChoice(nextQuery.hardness, hardnessOptions.map((option) => option.id), "all"));
    setCrystalFilter(initialChoice(nextQuery.crystal, crystalOptions, "all"));
    setColorFilter(initialChoice(nextQuery.color, colorOptions, "all"));
    setAdvancedOpen(nextQuery.filtersOpen);
    setHoveredSymbol(null);
    setHoveredMineral(null);
    setQuery("");
    setUiError(null);
  }, []);

  useLayoutEffect(() => {
    const updateLines = () => {
      const grid = gridRef.current;
      const source = elementRefs.current[activeSymbol];
      if (!grid || !source) {
        // Nothing selected: clear any lines left from the last element.
        setLineGeometry((current) => current.length ? [] : current);
        return;
      }
      const gridBox = grid.getBoundingClientRect();
      const sourceBox = source.getBoundingClientRect();
      const x1 = sourceBox.left - gridBox.left + sourceBox.width / 2;
      const y1 = sourceBox.top - gridBox.top + sourceBox.height / 2;
      const next = Array.from(connections.entries()).flatMap(([symbol, meta]) => {
        const target = elementRefs.current[symbol];
        if (!target || !meta.line) return [];
        const targetBox = target.getBoundingClientRect();
        return [{
          symbol,
          x1,
          y1,
          x2: targetBox.left - gridBox.left + targetBox.width / 2,
          y2: targetBox.top - gridBox.top + targetBox.height / 2,
          color: meta.color,
          width: meta.width,
        }];
      });
      setLineGeometry(next);
    };

    const frame = requestAnimationFrame(updateLines);
    const observer = new ResizeObserver(updateLines);
    if (gridRef.current) observer.observe(gridRef.current);
    window.addEventListener("resize", updateLines);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", updateLines);
    };
  }, [activeSymbol, connections]);

  useEffect(() => {
    const onFullscreenChange = () => setIsFullscreen(document.fullscreenElement === appRef.current);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const nextQuery = readAtlasQuery();
      applyAtlasQuery(nextQuery);
      const url = `${window.location.pathname}${serializeAtlasQuery(nextQuery)}${window.location.hash}`;
      if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== url) {
        window.history.replaceState(null, "", url);
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [applyAtlasQuery]);

  useEffect(() => {
    const next = serializeAtlasQuery({
      element: pinnedSymbol,
      mineral: pinnedMineral,
      compare: compareMode ? compareSymbols : null,
      family,
      hardness: hardnessFilter,
      crystal: crystalFilter,
      color: colorFilter,
      filtersOpen: advancedOpen,
    });
    const url = `${window.location.pathname}${next}${window.location.hash}`;
    if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== url) {
      const method = isInitialUrlSync.current ? "replaceState" : "pushState";
      window.history[method](null, "", url);
    }
    isInitialUrlSync.current = false;
  }, [advancedOpen, colorFilter, compareMode, compareSymbols, crystalFilter, family, hardnessFilter, pinnedMineral, pinnedSymbol]);

  const toggleFullscreen = async () => {
    setUiError(null);
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (appRef.current?.requestFullscreen) {
        await appRef.current.requestFullscreen();
      } else {
        setUiError("Full-screen mode is not supported by this browser.");
      }
    } catch {
      setUiError("Full-screen mode was blocked. Try again after interacting with the page.");
    }
  };

  const linePath = (line: (typeof lineGeometry)[number], index: number) => {
    const dx = line.x2 - line.x1;
    const dy = line.y2 - line.y1;
    const length = Math.max(Math.sqrt(dx * dx + dy * dy), 1);
    const bend = Math.min(24, length * 0.08) * (index % 2 === 0 ? 1 : -1);
    const cx = (line.x1 + line.x2) / 2 - (dy / length) * bend;
    const cy = (line.y1 + line.y2) / 2 + (dx / length) * bend;
    return `M ${line.x1} ${line.y1} Q ${cx} ${cy} ${line.x2} ${line.y2}`;
  };

  const hasRelationships = connections.size > 0;

  return (
    <main className="atlas-app" ref={appRef}>
      <header className="topbar">
        <h1>Mineral Periodic Atlas</h1>
        <div className="atlas-tools">
          <div
            className="search-wrap"
            onFocus={() => setSearchOpen(true)}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setSearchOpen(false);
            }}
            onKeyDown={(event) => {
              if (event.key !== "Escape") return;
              setQuery("");
              searchInputRef.current?.focus();
            }}
          >
            <Search size={16} aria-hidden="true" />
            <input
              ref={searchInputRef}
              value={query}
              onChange={(event) => { setQuery(event.target.value); setSearchOpen(true); }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  const match = searchElements(elements, event.currentTarget.value)[0];
                  if (match) chooseElement(match.symbol);
                }
              }}
              placeholder="Find an element…"
              aria-label="Find an element by name, symbol, or atomic number"
            />
            {searchOpen && query.trim() && (
              <div className="search-results" role="group" aria-label="Matching elements">
                {searchMatches.length ? searchMatches.map((item) => (
                  <button key={item.symbol} onClick={() => { chooseElement(item.symbol); searchInputRef.current?.focus(); }}>
                    <span className="search-symbol">{item.symbol}</span>
                    <span>{item.name}</span>
                    <small>{item.number}</small>
                  </button>
                )) : <div className="search-empty">No element matches “{query}”</div>}
              </div>
            )}
          </div>

          <button
            ref={compareToggleRef}
            className={compareMode ? "compare-toggle active" : "compare-toggle"}
            onClick={toggleCompareMode}
            aria-pressed={compareMode}
          >
            <GitCompareArrows size={15} aria-hidden="true" /> <span>Compare</span>
          </button>

          <button
            className={advancedOpen || activeAdvancedFilters ? "advanced-toggle active" : "advanced-toggle"}
            onClick={() => setAdvancedOpen((current) => !current)}
            aria-expanded={advancedOpen}
            aria-controls="advanced-filters"
          >
            <SlidersHorizontal size={15} aria-hidden="true" /> <span>Filters</span>
            {activeAdvancedFilters > 0 && <b>{activeAdvancedFilters}</b>}
          </button>

        <button className="icon-button" onClick={toggleFullscreen} aria-label={isFullscreen ? "Exit full screen" : "View full screen"}>
          {isFullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
        </button>
        </div>
      </header>

      <section className="explorer" aria-label="Mineral relationship explorer">
        {advancedOpen && (
          <section className="advanced-filters" id="advanced-filters" aria-label="Advanced mineral filters">
            <div className="filter-intro">
              <span className="caption-index">FILTER</span>
              <div><strong>Mineral properties</strong><small>Typical values</small></div>
            </div>
            <label>
              <span>Mohs hardness</span>
              <select aria-label="Mohs hardness" value={hardnessFilter} onChange={(event) => { setHardnessFilter(event.target.value as "all" | HardnessBand); setPinnedMineral(null); setHoveredMineral(null); }}>
                {hardnessOptions.map((option) => <option key={option.id} value={option.id}>{option.label} · {option.detail}</option>)}
              </select>
            </label>
            <label>
              <span>Crystal system</span>
              <select aria-label="Crystal system" value={crystalFilter} onChange={(event) => { setCrystalFilter(event.target.value as "all" | CrystalSystem); setPinnedMineral(null); setHoveredMineral(null); }}>
                {crystalOptions.map((option) => <option key={option} value={option}>{titleCase(option)}</option>)}
              </select>
            </label>
            <label>
              <span>Typical color</span>
              <select aria-label="Typical color" value={colorFilter} onChange={(event) => { setColorFilter(event.target.value as "all" | ColorGroup); setPinnedMineral(null); setHoveredMineral(null); }}>
                {colorOptions.map((option) => <option key={option} value={option}>{titleCase(option)}</option>)}
              </select>
            </label>
            <div className="filter-result" aria-live="polite"><b>{filteredMinerals.length}</b><span>minerals</span><i /> <b>{filteredLocalities.length}</b><span>mapped</span></div>
            <button className="clear-filters" onClick={clearAdvancedFilters} disabled={!activeAdvancedFilters}><RotateCcw size={12} /> Clear</button>
          </section>
        )}

        {(uiError || dataIssues.length > 0) && (
          <div className="error-banner" role="alert">
            <Info size={15} /> {uiError ?? `Dataset check found ${dataIssues.length} invalid reference${dataIssues.length === 1 ? "" : "s"}.`}
          </div>
        )}

        {compareMode && (
          <section className="compare-workspace" aria-label={`Compare ${compareA.name} and ${compareB.name}`}>
            <div className="compare-title">
              <div><span className="caption-index">COMPARE</span><strong>Element overlap</strong></div>
              <p>Choose a slot, then select any element from the table.</p>
              <button onClick={() => { setCompareMode(false); compareToggleRef.current?.focus(); }} aria-label="Close comparison"><X size={15} /></button>
            </div>
            <div className="compare-elements">
              <button className={compareSlot === 0 ? "compare-element active" : "compare-element"} aria-pressed={compareSlot === 0} onClick={() => setCompareSlot(0)}>
                <span>A</span><strong>{compareA.symbol}</strong><div><b>{compareA.name}</b><small>{comparison.left.length} minerals</small></div>
              </button>
              <div className="compare-junction"><GitCompareArrows size={16} /><span>{comparison.shared.length}</span><small>shared</small></div>
              <button className={compareSlot === 1 ? "compare-element active" : "compare-element"} aria-pressed={compareSlot === 1} onClick={() => setCompareSlot(1)}>
                <span>B</span><strong>{compareB.symbol}</strong><div><b>{compareB.name}</b><small>{comparison.right.length} minerals</small></div>
              </button>
            </div>
            <div className="compare-results">
              <div><span>Only {compareA.symbol}</span><b>{comparison.leftOnly.length}</b></div>
              <div className="shared-minerals">
                <span>Shared minerals{comparison.shared.length > 5 ? ` · first 5 of ${comparison.shared.length}` : ""}</span>
                <div>{comparison.shared.length ? comparison.shared.slice(0, 5).map((mineral) => <button key={mineral.id} onClick={() => { setPinnedSymbol(compareA.symbol); setPinnedMineral(mineral.id); setHoveredSymbol(null); setHoveredMineral(null); }}>{mineral.name}</button>) : <em>No shared mineral in the current filters</em>}</div>
              </div>
              <div><span>Only {compareB.symbol}</span><b>{comparison.rightOnly.length}</b></div>
            </div>
          </section>
        )}

        <div className="viz-layout">
          <section className="table-panel" aria-label="Interactive periodic table">
            <div className="sr-only" aria-live="polite">
              {hasRelationships ? `${connections.size} linked element${connections.size === 1 ? "" : "s"}` : activeElement ? "No linked elements in this view" : ""}
            </div>

            <div className="table-stage">
          <div className="filter-scroll" ref={familyStripRef} role="group" aria-label="Filter by mineral family">
            {filters.map((item) => (
              <button
                key={item.id}
                className={family === item.id ? "filter-chip active" : "filter-chip"}
                onClick={() => {
                  setFamily(item.id);
                  setPinnedMineral(null);
                  setHoveredMineral(null);
                }}
                aria-pressed={family === item.id}
              >
                {item.id !== "all" && <span style={{ background: familyColor(item.id) }} />}
                {item.label}
              </button>
            ))}
          </div>

            <div className="table-scroll" ref={tableScrollRef}>
              <div className="periodic-grid" ref={gridRef}>
                <div className="series-label lanthanide-label">Lanthanides</div>
                <div className="series-label actinide-label">Actinides</div>
                <div className="series-placeholder lanthanide-placeholder"><span>57–71</span></div>
                <div className="series-placeholder actinide-placeholder"><span>89–103</span></div>

                <svg className="connections" aria-hidden="true">
                  {lineGeometry.map((line, index) => (
                    <g key={`${activeSymbol}-${line.symbol}`}>
                      <path
                        d={linePath(line, index)}
                        stroke={line.color}
                        strokeWidth={line.width}
                        className="connection-path"
                      />
                    </g>
                  ))}
                </svg>

                {elements.map((item) => {
                  const isActive = item.symbol === activeSymbol;
                  const mineralCount = mineralCounts.get(item.symbol) ?? 0;
                  const link = connections.get(item.symbol);
                  // Every number on the table counts the same thing: known species, or the
                  // minerals in this atlas once a filter or a mineral is chosen.
                  const speciesCount = atlasData?.network.elements[item.symbol] ?? 0;
                  const cellCount = !wholeList ? mineralCount : usesNetwork && item.symbol !== activeSymbol ? 0 : speciesCount;
                  const isConnected = link !== undefined;
                  const compareIndex = compareMode ? compareSymbols.indexOf(item.symbol) : -1;
                  const isListed = cellCount > 0 || mineralCount > 0 || variableCounts.has(item.symbol);
                  const isDimmed = !isActive && !isConnected && (hasRelationships || !isListed);
                  return (
                    <button
                      key={item.symbol}
                      ref={(node) => { elementRefs.current[item.symbol] = node; }}
                      className={`element-cell kind-${item.kind}${isActive ? " is-active" : ""}${isConnected ? link.tint === null ? " is-connected" : " is-shaded" : ""}${link?.line ? " is-linked" : ""}${isDimmed ? " is-dimmed" : ""}${compareIndex === 0 ? " compare-a" : ""}${compareIndex === 1 ? " compare-b" : ""}`}
                      style={{ gridColumn: item.col, gridRow: item.row, ...(link?.tint != null ? { "--tint": `${link.tint}%` } : {}) } as React.CSSProperties}
                      onMouseEnter={() => setHoveredSymbol(item.symbol)}
                      onMouseLeave={() => setHoveredSymbol(null)}
                      onFocus={() => setHoveredSymbol(item.symbol)}
                      onBlur={() => setHoveredSymbol(null)}
                      onClick={() => chooseElement(item.symbol)}
                      aria-label={`${item.name}, ${item.symbol}, atomic number ${item.number}, ${mineralCountLabel(mineralCount, variableCounts.get(item.symbol) ?? 0)}${speciesCount ? `, in ${speciesCount} known mineral${speciesCount === 1 ? "" : "s"}` : ""}`}
                      aria-pressed={pinnedSymbol === item.symbol}
                    >
                      <span className="atomic-number">{item.number}</span>
                      {isConnected
                        ? <span className="link-count" title={`${link.count} ${usesNetwork ? "known" : "listed"} minerals contain both`}>{usesNetwork ? "" : "×"}{link.count}</span>
                        : cellCount > 0 && <span className="mineral-count" title={`${cellCount} ${wholeList ? "known minerals" : "matching minerals"}`}>{cellCount}</span>}
                      <strong>{item.symbol}</strong>
                    </button>
                  );
                })}
              </div>
            </div>

            </div>

            <div className="table-legend">
              {Object.entries(kindLabels).map(([kind, label]) => (
                <span key={kind}><i className={`legend-swatch kind-${kind}`} />{label}</span>
              ))}
              <span className="legend-note">{usesNetwork ? `Numbers: known minerals that also contain ${activeElement?.name.toLowerCase()}` : wholeList ? "Numbers: known minerals containing each element" : "Numbers: minerals in this atlas"}</span>
            </div>
          </section>

          <aside className="detail-panel" aria-label={activeElement ? `Minerals containing ${activeElement.name}` : "Minerals"}>
            {activeElement ? (
              <div className={`element-portrait kind-${activeElement.kind}`}>
                <span className="portrait-number">{activeElement.number}</span>
                <strong>{activeElement.symbol}</strong>
                <div>
                  <h2>{activeElement.name}</h2>
                  <p>{kindLabels[activeElement.kind]}</p>
                </div>
              </div>
            ) : (
              <div className="element-portrait is-empty">
                <h2>Pick an element</h2>
              </div>
            )}

            <div className="detail-scroll" ref={detailScrollRef}>
            {activeElement && atlasData?.facts[activeSymbol] && <ElementFactsPanel facts={atlasData.facts[activeSymbol]} />}
            {atlasData && partners.length > 0 && <PartnerList element={activeElement?.name.toLowerCase() ?? ""} total={atlasData.network.elements[activeSymbol] ?? 0} partners={partners} network={atlasData.network} onChoose={chooseElement} />}

            {activeElement && (
              <div className="detail-heading">
                <span>Minerals</span>
                <b>{elementMinerals.length}</b>
              </div>
            )}

            <div className={activeElement ? "mineral-list" : "mineral-list is-empty"}>
              {elementMinerals.length ? elementMinerals.map((mineral) => (
                <MineralCard
                  key={mineral.id}
                  mineral={mineral}
                  details={atlasData?.details[mineral.id] ?? null}
                  occupancy={listsMineralForElement(mineral, activeSymbol) ?? "required"}
                  active={activeMineralId === mineral.id}
                  pinned={pinnedMineral === mineral.id}
                  onEnter={() => setHoveredMineral(mineral.id)}
                  onLeave={() => setHoveredMineral(null)}
                  onClick={() => setPinnedMineral((current) => current === mineral.id ? null : mineral.id)}
                />
              )) : activeElement && (absenceReason(activeElement) ? (
                <div className="empty-state"><p>{absenceReason(activeElement)}</p></div>
              ) : (
                <div className="empty-state">
                  <span className="empty-orbit" />
                  <h3>No reference match</h3>
                  <p>No mineral in the current filter combination contains {activeElement.name}.</p>
                  <button onClick={() => { setFamily("all"); clearAdvancedFilters(); }}>Clear all filters <ChevronRight size={14} /></button>
                </div>
              ))}
            </div>
            </div>

            <button className="reset-button" onClick={() => {
              setPinnedSymbol("");
              setQuery("");
              setUiError(null);
              setHoveredSymbol(null);
              setFamily("all");
              setPinnedMineral(null);
              setHoveredMineral(null);
              setCompareMode(false);
              setCompareSymbols(["Si", "O"]);
              setCompareSlot(1);
              setAdvancedOpen(false);
              setHardnessFilter("all");
              setCrystalFilter("all");
              setColorFilter("all");
            }}>
              <RotateCcw size={14} /> Reset exploration
            </button>
          </aside>
        </div>
      </section>

      <section className="map-section" aria-label="World mineral locality map">
        <div className="map-toolbar">
          <strong>Localities</strong>
          <span>{filteredLocalities.length} shown · follows active filters · classic or type localities, not occurrence ranges</span>
        </div>
        <LocalityMap
          minerals={filteredMinerals}
          selectedId={pinnedMineral}
          onSelect={handleMapSelect}
          onHover={handleMapHover}
        />
      </section>
    </main>
  );
}

function MineralCard({
  mineral,
  details,
  occupancy,
  active,
  pinned,
  onEnter,
  onLeave,
  onClick,
}: {
  mineral: MineralData;
  details: MineralDetails | null;
  occupancy: "required" | "substitute";
  active: boolean;
  pinned: boolean;
  onEnter: () => void;
  onLeave: () => void;
  onClick: () => void;
}) {
  const meta = familyMeta[mineral.family];
  return (
    <article
      className={active ? "mineral-card active" : "mineral-card"}
      style={{ "--family-color": meta.color, "--family-glow": meta.glow } as React.CSSProperties}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      onFocus={onEnter}
      onBlur={(event) => {
        // Focus moving to a link inside the card must not close the details that hold it.
        if (!event.currentTarget.contains(event.relatedTarget)) onLeave();
      }}
    >
      <button
        className="mineral-select"
        aria-label={`Select ${mineral.name}`}
        aria-describedby={`mineral-summary-${mineral.id}`}
        aria-pressed={pinned}
        onClick={onClick}
      />
      {mineral.image ? (
        <span className="mineral-photo">
          <img src={publicUrl(mineral.image)} alt={pinned && details ? "" : mineral.imageAlt ?? `${mineral.name} mineral specimen`} loading="lazy" />
        </span>
      ) : <span className="mineral-gem" aria-hidden="true" />}
      <div className="mineral-copy">
        <span className="mineral-topline"><strong>{mineral.name}</strong><em>{occupancy === "substitute" ? "Variable" : meta.label}</em></span>
        <Formula>{mineral.formula}</Formula>
        <small id={`mineral-summary-${mineral.id}`}>{mineral.note}</small>
        <span className="mineral-traits">
          <i>H {hardnessLabel(mineral.hardness)}</i>
          <i>{titleCase(mineral.crystalSystem)}</i>
          <i>{titleCase(mineral.colorGroup)}</i>
        </span>
        {mineral.locality && (
          <span className="locality"><MapPin size={12} /> {mineral.locality}{mineral.country ? `, ${mineral.country}` : ""}</span>
        )}
        {pinned && details && (
          <div className="mineral-details">
            {mineral.image && <img className="mineral-photo-large" src={publicUrl(mineral.image)} alt={mineral.imageAlt ?? `${mineral.name} mineral specimen`} />}
            <FactList items={[
              ["Density", formatRange(details.density, "g/cm³")],
              ["Luster", details.luster],
              ["Streak", details.streak],
              ["Cleavage", details.cleavage],
              ["Clarity", details.transparency],
            ]} />
            <FactList wide items={[
              ["Forms", details.forms],
              ["Used for", details.uses],
              ["Found with", details.foundWith.join(", ")],
              ["Name", details.nameOrigin],
            ]} />
            <span className="fact-sources">{[
              ...details.sources,
              ...(details.usesSource && !details.sources.some((source) => source.url === details.usesSource) ? [{ name: "Uses", url: details.usesSource }] : []),
            ].filter((source) => source.url !== mineral.sourceUrl).map((source) => (
              <a key={source.url} href={source.url} target="_blank" rel="noreferrer">{source.name}</a>
            ))}</span>
          </div>
        )}
        {active && (mineral.localityContext || mineral.sourceUrl || mineral.imageSourceUrl || mineral.substitutes?.length) && (
          <span className="locality-detail">
            {mineral.substitutes?.length ? <span>Variable occupants: {mineral.substitutes.join(", ")}</span> : null}
            {mineral.occupancyNote && <span>{mineral.occupancyNote}</span>}
            {mineral.localityContext && <span>Example locality: {mineral.localityContext}</span>}
            {mineral.sourceUrl && <a href={mineral.sourceUrl} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}>Source <ArrowUpRight size={12} /></a>}
            {mineral.imageSourceUrl && <span className="photo-credit">
              Photo: {mineral.imageCredit} · <a href={mineral.imageLicenseUrl} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}>{mineral.imageLicense}</a>
              <a href={mineral.imageSourceUrl} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}>Original photo <ArrowUpRight size={12} /></a>
              <span>Specimen origin: {mineral.imageOrigin}. This illustration may differ from the mapped locality. Resized and cropped for display.</span>
            </span>}
          </span>
        )}
      </div>
      <ChevronRight className="card-arrow" size={15} />
    </article>
  );
}
