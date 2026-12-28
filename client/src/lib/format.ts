const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 });

export const formatNumber = (value: number) => number.format(value).replace("-", "−");

export const formatTemperature = (celsius: number | null) => celsius === null ? null : `${formatNumber(Math.round(celsius))} °C`;

export const formatRange = (range: [number, number] | null, unit: string) =>
  range === null ? null : `${range[0] === range[1] ? formatNumber(range[0]) : `${formatNumber(range[0])}–${formatNumber(range[1])}`} ${unit}`;

/** Crust abundance is easier to read as a percentage once it passes 0.1%. */
export const formatAbundance = (ppm: number | null) =>
  ppm === null ? null : ppm >= 1000 ? `${formatNumber(Number((ppm / 10000).toPrecision(3)))}%` : `${formatNumber(Number(ppm.toPrecision(3)))} ppm`;

/** Splits "[Ar] 3d6 4s2" so electron counts can be set as superscripts. */
export const configurationParts = (configuration: string) =>
  configuration.split(/\s+/).map((part) => {
    const match = /^(\d[spdf])(\d+)$/.exec(part);
    return match ? { shell: match[1], electrons: match[2] } : { shell: part, electrons: "" };
  });

/** Gases are given in g/L, where their densities are readable numbers. */
export const formatElementDensity = (density: number | null, state: string | null) =>
  density === null ? null : state === "gas" ? `${formatNumber(Number((density * 1000).toPrecision(3)))} g/L` : `${formatNumber(Number(density.toPrecision(4)))} g/cm³`;
