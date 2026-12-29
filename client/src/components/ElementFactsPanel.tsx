import type { ElementFacts, NetworkData } from "@/lib/atlasData";
import { configurationParts, formatAbundance, formatElementDensity, formatNumber, formatTemperature } from "@/lib/format";
import { TOP_PARTNERS, type Partner } from "@/lib/network";
import { FactList } from "./FactList";

/** Full source names are kept as link titles; the panel shows a short form. */
const shortSource = (name: string) => /Wikipedia/.test(name) ? "CRC via Wikipedia" : /Royal Society/.test(name) ? "RSC" : name.split(/[ :,]/)[0];

export function ElementFactsPanel({ facts }: { facts: ElementFacts }) {
  return (
    <section className="element-facts" aria-label="Element facts">
      <FactList items={[
        ["Atomic weight", facts.atomicWeight],
        ["Electrons", facts.configuration && configurationParts(facts.configuration).map((part, index) => (
          <span key={index}>{index > 0 && " "}{part.shell}{part.electrons && <sup>{part.electrons}</sup>}</span>
        ))],
        ["At 20 °C", facts.stateAt20C && facts.stateAt20C[0].toUpperCase() + facts.stateAt20C.slice(1)],
        ["Melts", formatTemperature(facts.meltingC)],
        [facts.meltingC === null && facts.stateAt20C === "solid" ? "Sublimes" : "Boils", formatTemperature(facts.boilingC)],
        ["Density", formatElementDensity(facts.density, facts.stateAt20C)],
        ["Electronegativity", facts.electronegativity === null ? null : formatNumber(facts.electronegativity)],
        ["In Earth’s crust", formatAbundance(facts.crustPpm)],
      ]} />
      <FactList wide items={[
        ["Used for", facts.uses],
        ["Comes from", facts.mainOre],
        ["Discovered", [facts.discovered, facts.discoveredBy].filter(Boolean).join(", ") || null],
      ]} />
      {facts.sources.length > 0 && (
        <p className="fact-sources">{facts.sources.map((source) => (
          <a key={source.url} href={source.url} title={source.name} target="_blank" rel="noreferrer">{shortSource(source.name)}</a>
        ))}</p>
      )}
    </section>
  );
}

export function PartnerList({ element, total, partners, network, onChoose }: { element: string; total: number; partners: Partner[]; network: NetworkData; onChoose: (symbol: string) => void }) {
  return (
    <section className="partner-list" aria-label="Elements found in the same minerals">
      <div className="detail-heading"><span>Found in the same minerals</span><b>{partners.length}</b></div>
      <p className="partner-note">Of {formatNumber(total)} known {total === 1 ? "mineral" : "minerals"} containing {element}, how many also contain:</p>
      <ul>
        {partners.slice(0, TOP_PARTNERS).map((partner) => (
          <li key={partner.symbol}>
            <button onClick={() => onChoose(partner.symbol)} aria-label={`${partner.symbol}, in ${partner.count} of the same minerals. Choose ${partner.symbol}`}>{partner.symbol}</button>
            <span className="partner-bar" aria-hidden="true"><i style={{ width: `${Math.max(2, partner.share * 100)}%` }} /></span>
            <b>{formatNumber(partner.count)}</b>
            <small>{partner.examples.slice(0, 3).join(", ")}</small>
          </li>
        ))}
      </ul>
      <p className="fact-sources">Counted from the <a href={network.url} target="_blank" rel="noreferrer">{network.list}</a></p>
    </section>
  );
}
