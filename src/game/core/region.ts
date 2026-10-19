import { registries } from "../registries/registry";
import type { MapNode, NodeKind, WorldMap } from "./world";

/** The authored starting region augments older empty world saves on demand. */
export function startingRegion(world: WorldMap | null): WorldMap {
  const sites = registries.all("mapSites");
  const nodes = Object.fromEntries(sites.map((site): [string, MapNode] => [site.id, {
    id: site.id, name: site.name, kind: site.kind as NodeKind,
    x: Number(site["x"]), y: Number(site["y"]), regionId: "manor-region",
    occupantIds: [], resourceIds: [], encounterTableId: typeof site["locationId"] === "string" ? site["locationId"] : null,
    isHostile: typeof site["locationId"] === "string",
  }]));
  return {
    width: world?.width ?? 100, height: world?.height ?? 100,
    regions: { ...world?.regions, "manor-region": {
      id: "manor-region", name: "The Manor Marches", biome: "temperate",
      nodeIds: sites.map((site) => site.id), successionLawId: "", controllingFactionId: null,
    } },
    nodes: { ...nodes, ...world?.nodes },
    edges: { manor: ["town"], town: sites.filter((site) => site.id !== "town").map((site) => site.id), ...world?.edges },
    expeditionVisits: { ...world?.expeditionVisits },
  };
}

export function recordOuting(world: WorldMap | null, locationId: string, day: number, victory: boolean): WorldMap {
  const next = startingRegion(world);
  const prior = next.expeditionVisits?.[locationId];
  return { ...next, expeditionVisits: { ...next.expeditionVisits, [locationId]: {
    outings: (prior?.outings ?? 0) + 1, victories: (prior?.victories ?? 0) + (victory ? 1 : 0), lastDay: day,
  } } };
}