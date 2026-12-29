# Data notes

Mineral Periodic Atlas contains a small, curated collection of simplified mineral
formulas. Links represent relationships in that collection, not chemical bonds,
measured abundance, or all combinations that can occur in nature.

## Required and variable occupants

`elements` contains the required elements in the record's represented formula.
`substitutes` contains selected variable occupants. Those lists are explicit
editorial choices, not the output of a formula parser. Parentheses can mark
hydroxyl groups, repeated units, variable occupants, or crystallographic sites.
They do not have one universal meaning.

The graph shows variable occupants when a mineral is hovered, focused, or pinned.
That union is a set of possibilities; it does not encode site proportions,
charge balance, or whether all alternatives can coexist. A missing element does
not establish that it never occurs in that mineral.

## Known species and shared elements

`client/src/data/network.json` counts the species in the
[IMA list of minerals, November 2026](https://cnmnc.units.it/files/editor/IMA_Master_List_(2026-11).pdf)
whose ideal formula contains each element, and each pair of elements. It covers
6,156 species: approved, grandfathered, renamed and redefined entries, plus six
marked "A?" in the list. The 96 entries marked questionable are left out. A pair
means two elements share a formula, not that they are bonded to each other.
"REE" in a formula names no single element, so it is not counted.

The table and "Found in the same minerals" use these counts. Once a family or trait filter, a
comparison or a mineral is chosen, the table counts the minerals in this atlas
instead, because the full list carries none of those traits.

To rebuild it from the text of a newer list:

```bash
pdftotext -layout IMA_Master_List.pdf ima.txt
pnpm exec tsx scripts/build-network.ts ima.txt client/src/data/network.json --atlas client/src/lib/mineralData.ts
```

## Element facts and mineral details

`client/src/data/element-facts.json` and `client/src/data/mineral-details.json`
list their sources with every record. An empty value means I found no source for
it; predicted values for the heaviest elements are left out.

- Bulk element values start from PubChem, checked against the Royal Society of
  Chemistry and handbook tables. Atomic weights are from CIAAW and electron
  configurations from NIST.
- Crust abundance is one published table (CRC Handbook, 97th edition), read
  through Wikipedia's copy of it.
- Carbon is graphite, arsenic is gray arsenic and phosphorus is white phosphorus.
- Mineral properties follow the Handbook of Mineralogy where it has them, then
  Webmineral. `densityBasis` says whether a density was measured or calculated.
- Densities for groups and series span their common members, not every one.
- Uses often describe the commodity, such as tin or copper, rather than one mineral.

## Reviewed formula choices

| Record | Representation | Sources |
|---|---|---|
| Olivine series | Si and O are shared; Mg and Fe vary between endmembers | [Forsterite](https://handbookofmineralogy.org/pdfs/forsterite.pdf), [fayalite](https://handbookofmineralogy.org/pdfs/fayalite.pdf) |
| Topaz | Al, Si, and O are shared; F and OH vary at the anion site. The IMA ideal formula is Al₂SiO₄F₂ | [F/OH site study](https://ejm.copernicus.org/articles/34/507/2022/) |
| Monazite rare-earth phosphate records | P and O shared; rare-earth occupancy varies; Ce is not universal | [Monazite-(Nd)](https://handbookofmineralogy.org/pdfs/monazite-Nd.pdf) |
| Wolframite series | W and O shared; Fe/Mn site varies | [Ferberite and its series](https://handbookofmineralogy.org/pdfs/ferberite.pdf) |
| Pollucite | Aluminosilicate framework holding Cs in its cavities, with variable Na and water | [Pollucite reference aggregation](https://pubchem.ncbi.nlm.nih.gov/compound/Pollucite) |
| Tourmaline group | Borosilicate framework; Al is among variable metal-site occupants | [Tourmaline nomenclature](https://repository.lsu.edu/geo_pubs/900/), [Museum Wales formula](https://museum.wales/mineralogy-of-wales/database/?mineral=238&name=Tourmaline) |
| Allanite-(Ce) | A named Ce-dominant species and ideal formula, rather than a claim covering the entire group | [Allanite-(Ce)](https://handbookofmineralogy.org/pdfs/allanite-Ce.pdf) |
| Rubicline | Rb-dominant species; K can substitute | [Original description](https://pubs.geoscienceworld.org/msa/ammin/article/83/11-12_Part_1/1335/43446/Rubicline-a-new-feldspar-from-San-Piero-in-Campo) |
| Pentlandite | Fe and Ni retained in the represented species formula; parentheses describe variable proportions | [Pentlandite](https://handbookofmineralogy.org/pdfs/pentlandite.pdf) |
| Tetrahedrite series | Cu, Sb and S shared; Fe, Zn and Ag vary. The IMA now names separate species such as tetrahedrite-(Fe) | [Tetrahedrite](https://www.handbookofmineralogy.org/pdfs/tetrahedrite.pdf) |
| Pyrochlore group | Nb and O shared; Ca, Na, OH and F vary. The IMA now names separate species such as fluorcalciopyrochlore | [Pyrochlore](https://www.handbookofmineralogy.org/pdfs/pyrochlore.pdf) |

## Navigation families

Family chips are a chemistry-oriented way to browse this small collection, not
a replacement for a formal structural classification. “Oxysalts (Mo/W/Nb/Ta)”
groups the selected tungstate, molybdate, niobate, and tantalate records.
Scheelite and powellite are calcium members of the scheelite group; the atlas
labels wolframite as the ferberite–hübnerite series, rather than as a single
IMA-approved species.

The IMA–CNMNC treatment places both the columbite group (including
Columbite-(Fe) and Tantalite-(Fe)) and the wolframite group (including ferberite
and hübnerite) inside the structurally defined columbite supergroup of oxides.
The atlas uses a separate editorial chemistry category for these filter controls;
other oxysalts, such as carbonates and sulfates, retain their own filter chips.
See [scheelite](https://www.handbookofmineralogy.org/pdfs/scheelite.pdf),
[powellite](https://www.handbookofmineralogy.org/pdfs/powellite.pdf), and the
[IMA–CNMNC classification](https://doi.org/10.1180/mgm.2022.105).

Small classes share a chip with a larger one: chromates with sulfates, vanadates
with phosphates, hydroxides with oxides, and selenides, arsenides, antimonides
and tellurides with sulfides.

Tourmaline's general-formula V and W are site labels. They must not be parsed as
vanadium and tungsten. This does not claim that vanadium never occurs in
natural tourmaline: the selected substitutions are not exhaustive.

The garnet, apatite, monazite, and tourmaline rows are deliberately limited
summaries of familiar compositions, not complete mineral-supergroup definitions.
Each broader group can include chemistry beyond this collection's formula.

## Properties, places, and images

Hardness ranges, crystal systems, and typical colors support browsing. They do
not describe every specimen. Map coordinates mark selected classic or type
localities, sometimes a district or regional approximation. They are not
sampling locations or distribution boundaries.

The hardness filter lists a mineral under every band its Mohs range reaches,
so gold (2.5–3) appears under both Soft and Moderate.

Rhombohedral minerals are listed as trigonal. Millerite's space group is R3m;
the [Handbook of Mineralogy](https://www.handbookofmineralogy.org/pdfs/millerite.pdf)
files it, like calcite and quartz, under its broader “hexagonal” heading. A
mineral with more than one polytype is listed under one of them: talc is
triclinic or monoclinic and appears here as monoclinic.

A photograph illustrates the mineral. Its specimen origin can differ from the
mapped locality. Photo credits identify that distinction where the source
provides an origin. Thumbnail display crops the image; open the original photo
to inspect its full composition. Screen color is not a diagnostic mineral test.

Monazite-(Sm) and xenotime-(Yb) show an unknown hardness because I found no
published value. Rubicline and rheniite do too: the Handbook of Mineralogy
lists their hardness as not determined
([rubicline](https://www.handbookofmineralogy.org/pdfs/rubicline.pdf),
[rheniite](https://www.handbookofmineralogy.org/pdfs/rheniite.pdf)). Otavite, indite, irarsite, erlichmanite
and stibiopalladinite are also unknown: the Handbook gives no measured Mohs
value for them. A mineral with unknown hardness appears under no hardness
filter. Gadolinium stays a variable occupant only: I found no color or hardness
for monazite-(Gd).

## Validation limits

The data validator checks element symbols, duplicate records, property ranges,
locality metadata, and image-credit completeness. Regression tests cover selected
formula decisions and graph behavior. These checks do not certify the full
collection as a mineralogical database. Corrections should include a source and
a test when they change the meaning of the graph.
