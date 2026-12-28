import { matchesHardnessBand, type HardnessBand, type MineralData } from "./mineralData";
import { listsMineralForElement } from "./occupancy";

export type MineralFilters = {
  family: string;
  hardness: string;
  crystal: string;
  color: string;
};

/** The one rule for whether a record passes the family and property filters. */
export function matchesMineralFilters(mineral: MineralData, filters: MineralFilters): boolean {
  return (
    (filters.family === "all" || mineral.family === filters.family) &&
    (filters.hardness === "all" || matchesHardnessBand(mineral.hardness, filters.hardness as HardnessBand)) &&
    (filters.crystal === "all" || mineral.crystalSystem === filters.crystal) &&
    (filters.color === "all" || mineral.colorGroup === filters.color)
  );
}

/** True when a selected mineral would have a card for this element under these filters. */
export function mineralIsReachable(mineral: MineralData | undefined, element: string, filters: MineralFilters): boolean {
  return Boolean(mineral && listsMineralForElement(mineral, element) && matchesMineralFilters(mineral, filters));
}
