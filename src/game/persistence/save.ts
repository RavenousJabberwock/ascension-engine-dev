/**
 * Ascension Engine — dual-method saving (Spec §7).
 * 1. Browser storage (localStorage).
 * 2. Unencrypted JSON export/import for text-editor save scumming.
 */

import type { GameState } from "../engine/types";
import type { Character } from "../core/entities";
import type { WorldMap } from "../core/world";
import type { EstateState } from "../core/estate";
import type { ModPack } from "../core/mods";

export interface SaveFile {
  version: 1;
  savedAt: string;
  gameState: GameState;
  characters: Character[];
  world: WorldMap | null;
  simDay: number;
  partyIds?: string[];
  estate?: EstateState | null;
  /** Enabled packs travel with exported saves so their content can be restored. */
  mods?: ModPack[];
}

const STORAGE_KEY = "ascension-engine-save";

export function buildSaveFile(
  gameState: GameState,
  characters: Character[],
  world: WorldMap | null,
  simDay: number,
  extra: { partyIds?: string[]; estate?: EstateState | null; mods?: ModPack[] } = {},
): SaveFile {
  return {
    version: 1,
    savedAt: new Date().toISOString(),
    gameState,
    characters,
    world,
    simDay,
    ...extra,
  };
}

export function saveToBrowser(save: SaveFile): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
}

export function loadFromBrowser(): SaveFile | null {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  return parseSave(raw);
}

export function exportToJson(save: SaveFile): string {
  return JSON.stringify(save, null, 2);
}

export function importFromJson(json: string): SaveFile {
  return parseSave(json);
}

export function downloadSave(save: SaveFile, filename = "ascension-save.json"): void {
  const blob = new Blob([exportToJson(save)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function parseSave(raw: string): SaveFile {
  const parsed = JSON.parse(raw) as SaveFile;
  if (parsed.version !== 1) {
    throw new Error(`Unsupported save version: ${parsed.version}`);
  }
  return parsed;
}

export function clearBrowserSave(): void {
  localStorage.removeItem(STORAGE_KEY);
}
