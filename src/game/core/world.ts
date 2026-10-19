/**
 * Ascension Engine — world model (Spec §2, §6).
 * Procedural regions, towns, dungeons, and market nodes on a 2D tile grid.
 */

export type NodeKind = "town" | "wilderness" | "dungeon" | "market" | "landmark";

export interface MapNode {
  id: string;
  kind: NodeKind;
  name: string;
  x: number;
  y: number;
  regionId: string;
  /** Character ids currently present at this node. */
  occupantIds: string[];
  /** Discoverable resources / encounter tables keyed by registry id. */
  resourceIds: string[];
  encounterTableId: string | null;
  /** Whether travel here counts as strenuous (blocked by recall strain). */
  isHostile: boolean;
}

export interface Region {
  id: string;
  name: string;
  biome: string;
  nodeIds: string[];
  /** Regional succession law id — drives dynastic inheritance (Spec §4). */
  successionLawId: string;
  controllingFactionId: string | null;
}

export interface WorldMap {
  width: number;
  height: number;
  regions: Record<string, Region>;
  nodes: Record<string, MapNode>;
  /** Adjacency for click/keyboard node navigation. */
  edges: Record<string, string[]>;
  /** Completed outings by registered location; absent in older saves. */
  expeditionVisits?: Record<string, { outings: number; victories: number; lastDay: number }>;
}

/** Procedural world generation entry point (Spec §6). Stub for now. */
export function generateWorld(seed: number, width = 24, height = 24): WorldMap {
  // TODO: seeded region/town/dungeon/market placement with NPC daily cycles.
  void seed;
  return { width, height, regions: {}, nodes: {}, edges: {} };
}
