/**
 * Ascension Engine — extensible JSON registry architecture (Spec §7).
 * All game content (races, items, events, tiles, laws) lives in raw JSON
 * registries. Mods inject extra JSON or script hooks at runtime without
 * recompiling the core.
 */

export type RegistryKind =
  | "farms"
  | "tavern"
  | "travelRegions"
  | "passages"
  | "chatter"
  | "territories"
  | "landPolicies"
  | "tradeMarkets"
  | "forging"
  | "factions"
  | "decrees"
  | "organizations"
  | "weather"
  | "stocks"
  | "bonds"
  | "quests"
  | "titles"
  | "rivals"
  | "seasons"
  | "socialActivities"
  | "biomes"
  | "adventures"
  | "pets"
  | "worldEvents"
  | "townSites"
  | "assignments"
  | "mapSites"
  | "races"
  | "recipes"
  | "biomancy"
  | "items"
  | "events"
  | "tiles"
  | "successionLaws"
  | "skills"
  | "backgrounds"
  | "classes"
  | "traits"
  | "jobs"
  | "rooms"
  | "locations"
  | "spells"
  | "enchants"
  | "followers"
  | "enemies";

export interface RegistryEntry {
  id: string;
  name: string;
  description?: string;
  kind?: string;
  tier?: string;
  category?: string;
  abilityModifiers?: Record<string, number>;
  effects?: Record<string, number | string | boolean>;
  baseLifespan?: number;
  startingSkills?: string[];
  primary?: string[];
  [key: string]: unknown;
}

type RegistryData = Record<RegistryKind, Record<string, RegistryEntry>>;

/** Script hook: a mod-supplied function mutating game logic dynamically. */
export interface ModHook {
  id: string;
  /** Lifecycle event names, e.g. "onDayTick", "onCombatStart", "onCraft". */
  event: string;
  handler: (context: unknown) => void;
}

class RegistryManager {
  private data: RegistryData = {
    farms: {},
    tavern: {},
    travelRegions: {},
    passages: {},
    chatter: {},
    territories: {},
    landPolicies: {},
    tradeMarkets: {},
    forging: {},
    factions: {},
    decrees: {},
    organizations: {},
    weather: {},
    stocks: {},
    bonds: {},
    quests: {},
    titles: {},
    rivals: {},
    seasons: {},
    socialActivities: {},
    biomes: {},
    adventures: {}, pets: {},
    worldEvents: {},
    townSites: {},
    assignments: {},
    mapSites: {},
    races: {},
    items: {},
    events: {},
    tiles: {},
    successionLaws: {},
    skills: {},
    backgrounds: {},
    classes: {},
    traits: {},
    jobs: {},
    rooms: {},
    locations: {},
    enemies: {}, recipes: {}, biomancy: {},
    spells: {}, enchants: {}, followers: {},
  };
  private hooks: ModHook[] = [];

  load(kind: RegistryKind, entries: RegistryEntry[]): void {
    for (const entry of entries) this.data[kind][entry.id] = entry;
  }

  removePrefix(kind: RegistryKind, prefix: string): void {
    for (const id of Object.keys(this.data[kind])) if (id.startsWith(prefix)) delete this.data[kind][id];
  }

  get<T extends RegistryEntry>(kind: RegistryKind, id: string): T | undefined {
    return this.data[kind][id] as T | undefined;
  }

  all<T extends RegistryEntry>(kind: RegistryKind): T[] {
    return Object.values(this.data[kind]) as T[];
  }

  /** Mod injection point: merge arbitrary JSON content into a registry. */
  injectJson(kind: RegistryKind, json: string): void {
    const parsed = JSON.parse(json) as RegistryEntry[];
    this.load(kind, parsed);
  }

  /** Mod injection point: register a raw script hook. */
  registerHook(hook: ModHook): void {
    this.hooks.push(hook);
  }

  runHooks(event: string, context: unknown): void {
    for (const hook of this.hooks) {
      if (hook.event === event) hook.handler(context);
    }
  }
}

export const registries = new RegistryManager();
