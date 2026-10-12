/**
 * Loads the bundled JSON registries into the registry manager at startup.
 */

import { registries, type RegistryEntry } from "./registry";
import races from "./data/races.json";
import items from "./data/items.json";
import events from "./data/events.json";
import tiles from "./data/tiles.json";

let bootstrapped = false;

export function bootstrapRegistries(): void {
  if (bootstrapped) return;
  bootstrapped = true;
  registries.load("races", races as RegistryEntry[]);
  registries.load("items", items as RegistryEntry[]);
  registries.load("events", events as RegistryEntry[]);
  registries.load("tiles", tiles as RegistryEntry[]);
}
