import { REGISTRY_KINDS, registries, type ModScriptAction, type ModScriptDefinition, type ModScriptEvent, type RegistryEntry, type RegistryKind } from "../registries/registry";
import type { Character } from "./entities";
import type { EstateState } from "./estate";

export const MOD_FORMAT = "ascension-forge-mod";
export const MOD_STORAGE_KEY = "ascension-forge-mods-v1";
const EVENTS: readonly ModScriptEvent[] = ["onDawn", "onJobComplete", "onBattleVictory"];
const ID = /^[a-z0-9][a-z0-9-]{0,39}$/;

export interface ModPack {
  format: typeof MOD_FORMAT;
  formatVersion: 1;
  id: string;
  name: string;
  version: string;
  description: string;
  author?: string;
  registries?: Partial<Record<RegistryKind, RegistryEntry[]>>;
  scripts?: ModScriptDefinition[];
}
export interface InstalledMod { pack: ModPack; enabled: boolean }
export interface ModScriptState { lastDawn?: number }

let library: InstalledMod[] = [];
const record = (value: unknown): Record<string, unknown> | undefined =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
const text = (value: unknown, label: string, max: number): string => {
  if (typeof value !== "string" || !value.trim() || value.length > max) throw new Error(`${label} must be 1–${max} characters.`);
  return value.trim();
};
const id = (value: unknown, label: string): string => {
  const out = text(value, label, 40);
  if (!ID.test(out)) throw new Error(`${label} must use lowercase letters, numbers and hyphens.`);
  return out;
};
const integer = (value: unknown, label: string, min: number, max: number): number => {
  if (!Number.isSafeInteger(value) || Number(value) < min || Number(value) > max) throw new Error(`${label} must be a whole number from ${min} to ${max}.`);
  return Number(value);
};

function safeJson(value: unknown, depth = 0): void {
  if (depth > 10) throw new Error("Mod content is nested too deeply.");
  if (Array.isArray(value)) { for (const child of value) safeJson(child, depth + 1); return; }
  const obj = record(value);
  if (!obj) return;
  for (const [key, child] of Object.entries(obj)) {
    if (["__proto__", "prototype", "constructor"].includes(key)) throw new Error(`Unsafe mod field: ${key}.`);
    safeJson(child, depth + 1);
  }
}

/** Match the bundled content's field shapes, without copying balance values into UI code. */
function validateContentShape(value: unknown, examples: unknown[], label: string): void {
  if (!examples.length) return;
  const shape = (v: unknown) => Array.isArray(v) ? "array" : v === null ? "null" : typeof v;
  const matching = examples.filter(v => shape(v) === shape(value));
  if (!matching.length) throw new Error(`${label} has the wrong field type.`);
  if (Array.isArray(value)) {
    const members = matching.flatMap(v => Array.isArray(v) ? v : []);
    for (const child of value) validateContentShape(child, members, `${label} entry`);
    return;
  }
  const obj = record(value);
  if (!obj) return;
  const samples = matching.map(record).filter((v): v is Record<string, unknown> => Boolean(v));
  const first = samples[0];
  if (!first) return;
  for (const key of Object.keys(first)) {
    if (key === "description" || key === "sold" || key === "cargo" || key === "cargoCapacity" || key === "maneuver" || key === "reckoning") continue;
    if (samples.every(sample => key in sample) && !(key in obj)) throw new Error(`${label} needs ${key}.`);
  }
  for (const [key, child] of Object.entries(obj)) {
    // Faction ids are dictionary keys, not required fields from a bundled example.
    if (key === "standing" && label.includes(".choices entry")) continue;
    const values = samples.filter(sample => key in sample).map(sample => sample[key]);
    validateContentShape(child, values, `${label}.${key}`);
  }
}

function action(value: unknown): ModScriptAction {
  const obj = record(value);
  if (!obj) throw new Error("Every script action must be an object.");
  switch (obj["type"]) {
    case "addGold": return { type: "addGold", amount: integer(obj["amount"], "Gold amount", -5000, 5000) };
    case "addItem": return { type: "addItem", itemId: text(obj["itemId"], "Item id", 90), quantity: integer(obj["quantity"], "Item quantity", 1, 20) };
    case "restoreEnergy": return { type: "restoreEnergy", amount: integer(obj["amount"], "Energy amount", 1, 100) };
    case "changeStress": return { type: "changeStress", amount: integer(obj["amount"], "Stress change", -50, 50) };
    case "chronicle": return { type: "chronicle", text: text(obj["text"], "Chronicle text", 240) };
    default: throw new Error("Unknown script action. Use addGold, addItem, restoreEnergy, changeStress or chronicle.");
  }
}

export function validateModPack(value: unknown): ModPack {
  safeJson(value);
  if ((JSON.stringify(value)?.length ?? 0) > 500_000) throw new Error("Mod files must be smaller than 500 KB.");
  const obj = record(value);
  if (!obj || obj["format"] !== MOD_FORMAT || obj["formatVersion"] !== 1) throw new Error(`Expected ${MOD_FORMAT}, formatVersion 1.`);
  const pack: ModPack = {
    format: MOD_FORMAT, formatVersion: 1,
    id: id(obj["id"], "Mod id"), name: text(obj["name"], "Mod name", 80),
    version: text(obj["version"], "Mod version", 20), description: text(obj["description"], "Description", 500),
    ...(obj["author"] !== undefined ? { author: text(obj["author"], "Author", 80) } : {}),
  };
  const content = record(obj["registries"]);
  if (obj["registries"] !== undefined && !content) throw new Error("Registries must be an object.");
  let entryCount = 0;
  if (content) {
    const registriesOut: Partial<Record<RegistryKind, RegistryEntry[]>> = {};
    for (const [kind, rawEntries] of Object.entries(content)) {
      if (!REGISTRY_KINDS.includes(kind as RegistryKind)) throw new Error(`Unknown registry: ${kind}.`);
      if (!Array.isArray(rawEntries) || rawEntries.length > 100) throw new Error(`${kind} must be an array of at most 100 entries.`);
      const entries = rawEntries.map((raw) => {
        const entry = record(raw);
        if (!entry) throw new Error(`${kind} entries must be objects.`);
        const bundled = registries.all(kind as RegistryKind).filter(e => !e.id.includes(":"));
        const sameKind = bundled.filter(e => e.kind === entry["kind"]);
        validateContentShape(entry, sameKind.length ? sameKind : bundled, `${kind} content`);
        if (kind === "rivals" && entry["maneuver"] !== undefined) {
          const maneuver = record(entry["maneuver"]);
          if (!maneuver || !["land", "council", "prestige"].includes(String(maneuver["kind"]))) throw new Error("Rival maneuver kind must be land, council or prestige.");
          text(maneuver["name"], "Maneuver name", 100);
          text(maneuver["description"], "Maneuver description", 1000);
        }
        if (kind === "stewardPolicies") {
          integer(entry["restStress"], "Policy rest threshold", 0, 100);
          const prefers = entry["prefers"];
          if (!Array.isArray(prefers) || prefers.some((x) => !["gold", "items", "recovery"].includes(String(x)))) throw new Error("Policy preferences must list gold, items or recovery.");
        }
        if (kind === "voyageHazards") {
          if (!["ship", "airship"].includes(String(entry["kind"]))) throw new Error("Voyage hazard kind must be ship or airship.");
          text(entry["description"], "Hazard description", 1000);
          const options = entry["options"];
          if (!Array.isArray(options) || options.length < 2 || options.length > 4) throw new Error("Voyage hazards need two to four options.");
          const ids = options.map((raw) => {
            const option = record(raw);
            if (!option) throw new Error("Hazard options must be objects.");
            text(option["label"], "Hazard option label", 100);
            text(option["outcome"], "Hazard option outcome", 300);
            if (option["gold"] !== undefined) integer(option["gold"], "Hazard gold", -100000, 100000);
            if (option["delay"] !== undefined) integer(option["delay"], "Hazard delay", 0, 5);
            if (option["cargoLoss"] !== undefined) integer(option["cargoLoss"], "Hazard cargo loss", 0, 100);
            for (const key of ["stress", "morale"]) if (option[key] !== undefined) integer(option[key], `Hazard ${key}`, -50, 50);
            return { id: text(option["id"], "Hazard option id", 90), free: !(Number(option["gold"] ?? 0) < 0) };
          });
          if (new Set(ids.map((o) => o.id)).size !== ids.length) throw new Error("Hazard option ids must be unique.");
          if (!ids.some((o) => o.id === entry["default"] && o.free)) throw new Error("A voyage hazard's default must name an option that costs no gold.");
        }
        if (kind === "rivalStances") {
          integer(entry["hostility"], "Stance hostility", 0, 100);
          const severity = entry["severity"];
          if (typeof severity !== "number" || !(severity >= 1 && severity <= 3)) throw new Error("Stance severity must be between 1 and 3.");
        }
        if (kind === "cadetAppeals") {
          if (!["aid", "title", "feud"].includes(String(entry["kind"]))) throw new Error("Cadet appeal kind must be aid, title or feud.");
          text(entry["description"], "Appeal description", 1000);
          integer(entry["refuseTies"], "Appeal refusal ties", -100, 0);
          for (const key of ["grant", "compromise"]) {
            const offer = record(entry[key]);
            if (!offer) throw new Error(`Cadet appeal ${key} must be an object.`);
            text(offer["label"], "Appeal response label", 100);
            integer(offer["ties"], "Appeal ties", 0, 100);
            if (offer["gold"] !== undefined) integer(offer["gold"], "Appeal gold", 0, 100000);
            if (offer["influence"] !== undefined) integer(offer["influence"], "Appeal influence", 0, 100);
            const rate = offer["goldRate"];
            if (rate !== undefined && (typeof rate !== "number" || !(rate >= 0 && rate <= 1))) throw new Error("Appeal goldRate must be between 0 and 1.");
          }
        }
        if (kind === "events" && entry["kind"] === "household") {
          if (entry["requiresTerritory"] !== undefined) text(entry["requiresTerritory"], "Petition territory", 90);
          for (const rawChoice of Array.isArray(entry["choices"]) ? entry["choices"] : []) {
            const choice = record(rawChoice);
            if (!choice) throw new Error("Event choices must be objects.");
            for (const key of ["influence", "unrest"]) if (choice[key] !== undefined) integer(choice[key], `Event ${key}`, -100, 100);
            if (choice["standing"] !== undefined) {
              const standing = record(choice["standing"]);
              if (!standing) throw new Error("Event standing must be an object.");
              for (const [factionId, change] of Object.entries(standing)) {
                text(factionId, "Faction id", 90);
                integer(change, "Event standing change", -100, 100);
              }
            }
          }
        }
        entryCount += 1;
        return { ...entry, id: id(entry["id"], `${kind} entry id`), name: text(entry["name"], `${kind} entry name`, 100), ...(entry["description"] !== undefined ? { description: text(entry["description"], "Entry description", 1000) } : {}) } as RegistryEntry;
      });
      if (new Set(entries.map(e => e.id)).size !== entries.length) throw new Error(`${kind} contains duplicate entry ids.`);
      registriesOut[kind as RegistryKind] = entries;
    }
    pack.registries = registriesOut;
  }
  if (obj["scripts"] !== undefined) {
    if (!Array.isArray(obj["scripts"]) || obj["scripts"].length > 50) throw new Error("Scripts must be an array of at most 50 entries.");
    pack.scripts = obj["scripts"].map((raw) => {
      const script = record(raw);
      if (!script || !EVENTS.includes(script["event"] as ModScriptEvent)) throw new Error("Script events are onDawn, onJobComplete and onBattleVictory.");
      if (!Array.isArray(script["actions"]) || script["actions"].length < 1 || script["actions"].length > 20) throw new Error("Each script needs 1–20 actions.");
      return { id: id(script["id"], "Script id"), event: script["event"] as ModScriptEvent, actions: script["actions"].map(action) };
    });
  }
  if (!entryCount && !pack.scripts?.length) throw new Error("A mod needs registry content or at least one script.");
  if (entryCount > 200) throw new Error("A mod can contain at most 200 registry entries.");
  return pack;
}

export function parseModPack(json: string): ModPack {
  if (json.length > 500_000) throw new Error("Mod files must be smaller than 500 KB.");
  let value: unknown;
  try { value = JSON.parse(json); } catch { throw new Error("That file is not valid JSON."); }
  return validateModPack(value);
}

export function applyModLibrary(next: InstalledMod[]): void {
  if (next.length > 50) throw new Error("Install at most 50 mod packs.");
  if (new Set(next.map(m => m.pack.id)).size !== next.length) throw new Error("Duplicate mod ids are not allowed.");
  library = next.map((installed) => ({ pack: validateModPack(installed.pack), enabled: installed.enabled }));
  registries.clearMods();
  for (const installed of library) {
    if (!installed.enabled) continue;
    const { pack } = installed;
    for (const [kind, entries] of Object.entries(pack.registries ?? {})) {
      registries.loadMod(kind as RegistryKind, (entries ?? []).map((entry) => ({ ...entry, id: `${pack.id}:${entry.id}` })));
    }
    for (const script of pack.scripts ?? []) registries.registerScript({ ...script, id: `${pack.id}:${script.id}`, modId: pack.id, modName: pack.name });
  }
}

export function getModLibrary(): InstalledMod[] { return library; }
export const enabledModPacks = (): ModPack[] => library.filter((m) => m.enabled).map((m) => m.pack);

function persist(next: InstalledMod[]): InstalledMod[] {
  if (next.length > 50) throw new Error("Install at most 50 mod packs.");
  const validated = next.map(m => ({ pack: validateModPack(m.pack), enabled: m.enabled }));
  if (typeof localStorage !== "undefined") localStorage.setItem(MOD_STORAGE_KEY, JSON.stringify(validated));
  applyModLibrary(validated);
  return validated;
}
export function loadModLibrary(): InstalledMod[] {
  if (typeof localStorage === "undefined") return library;
  const raw = localStorage.getItem(MOD_STORAGE_KEY);
  if (!raw) { applyModLibrary([]); return library; }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length > 50) throw new Error("Invalid mod library");
    const next = parsed.map((entry) => {
      const obj = record(entry);
      if (!obj || typeof obj["enabled"] !== "boolean") throw new Error("Invalid installed mod");
      return { pack: validateModPack(obj["pack"]), enabled: obj["enabled"] };
    });
    applyModLibrary(next);
  } catch {
    localStorage.removeItem(MOD_STORAGE_KEY);
    applyModLibrary([]);
  }
  return library;
}
export function installMod(json: string): InstalledMod[] {
  const pack = parseModPack(json);
  const existing = library.find((m) => m.pack.id === pack.id);
  return persist([...library.filter((m) => m.pack.id !== pack.id), { pack, enabled: existing?.enabled ?? true }]);
}
export function setModEnabled(modId: string, enabled: boolean): InstalledMod[] {
  return persist(library.map((m) => m.pack.id === modId ? { ...m, enabled } : m));
}
export function removeMod(modId: string): InstalledMod[] {
  return persist(library.filter((m) => m.pack.id !== modId));
}
export function adoptModPacks(packs: ModPack[] | undefined): InstalledMod[] {
  if (packs === undefined) { applyModLibrary(library); return library; }
  if (!Array.isArray(packs) || packs.length > 50) throw new Error("A save can contain at most 50 mod packs.");
  const valid = packs.map(validateModPack);
  const adopted = new Map<string, InstalledMod>(library.map((m) => [m.pack.id, { ...m, enabled: false }]));
  for (const pack of valid) adopted.set(pack.id, { pack, enabled: true });
  return persist([...adopted.values()]);
}

export function runModScripts(event: ModScriptEvent, estate: EstateState, party: Character[]): { estate: EstateState; party: Character[] } {
  const scripts = registries.scriptsFor(event);
  if (!scripts.length || (event === "onDawn" && estate.modScripts?.lastDawn === estate.day)) return { estate, party };
  let next = estate;
  let characters = party;
  for (const script of scripts) {
    for (const act of script.actions) {
      if (act.type === "addGold") next = { ...next, gold: Math.max(0, next.gold + act.amount) };
      if (act.type === "addItem" && registries.get("items", act.itemId)) next = { ...next, inventory: { ...next.inventory, [act.itemId]: (next.inventory[act.itemId] ?? 0) + act.quantity } };
      if (act.type === "restoreEnergy") next = { ...next, energy: { ...next.energy, ...Object.fromEntries(characters.map((c) => [c.id, Math.min(100, (next.energy[c.id] ?? 0) + act.amount)])) } };
      if (act.type === "changeStress") characters = characters.map((c) => ({ ...c, psyche: { ...c.psyche, stress: Math.max(0, Math.min(100, c.psyche.stress + act.amount)) } }));
      if (act.type === "chronicle") next = { ...next, log: [{ day: next.day, text: `${script.modName ?? "Mod"}: ${act.text}` }, ...next.log].slice(0, 60) };
    }
  }
  if (event === "onDawn") next = { ...next, modScripts: { ...next.modScripts, lastDawn: next.day } };
  return { estate: next, party: characters };
}

export const EXAMPLE_MOD: ModPack = {
  format: MOD_FORMAT, formatVersion: 1, id: "hearthshire-gift", name: "Hearthshire Starter Gift", version: "1.0.0",
  description: "Adds a marketable lucky charm and a small dawn gift from an appreciative village.",
  author: "Ascension Forge",
  registries: { items: [{ id: "lucky-charm", name: "Hearthshire Lucky Charm", kind: "trinket", buyPrice: 25, sold: true, description: "A bright river stone threaded on red string. A tiny reminder that someone is rooting for you." }] },
  scripts: [
    { id: "morning-gift", event: "onDawn", actions: [{ type: "addGold", amount: 5 }, { type: "chronicle", text: "Hearthshire sends 5 gold with its thanks." }] },
    { id: "victory-cheer", event: "onBattleVictory", actions: [{ type: "changeStress", amount: -2 }] },
  ],
};
