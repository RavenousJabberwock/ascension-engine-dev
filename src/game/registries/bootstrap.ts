/**
 * Loads the bundled JSON registries into the registry manager at startup.
 */

import { registries, type RegistryEntry } from "./registry";
import races from "./data/races.json";
import items from "./data/items.json";
import events from "./data/events.json";
import tiles from "./data/tiles.json";
import backgrounds from "./data/backgrounds.json";
import classes from "./data/classes.json";
import traits from "./data/traits.json";
import jobs from "./data/jobs.json";
import rooms from "./data/rooms.json";
import locations from "./data/locations.json";
import enemies from "./data/enemies.json";
import recipes from "./data/recipes.json";
import mapSites from "./data/map-sites.json";
import biomancy from "./data/biomancy.json";
import assignments from "./data/assignments.json";
import spells from "./data/spells.json";
import enchants from "./data/enchants.json";
import followers from "./data/followers.json";
import townSites from "./data/town-sites.json";
import worldEvents from "./data/world-events.json";
import adventures from "./data/adventures.json";
import pets from "./data/pets.json";
import biomes from "./data/biomes.json";
import socialActivities from "./data/social-activities.json";
import quests from "./data/quests.json";
import titles from "./data/titles.json";
import rivals from "./data/rivals.json";
import seasons from "./data/seasons.json";
import stocks from "./data/stocks.json";
import bonds from "./data/bonds.json";
import weather from "./data/weather.json";
import organizations from "./data/organizations.json";
import factions from "./data/factions.json";
import decrees from "./data/decrees.json";
import forging from "./data/forging.json";
import tradeMarkets from "./data/trade-markets.json";
import territories from "./data/territories.json";
import landPolicies from "./data/land-policies.json";

let bootstrapped = false;

export function bootstrapRegistries(): void {
  if (bootstrapped) return;
  bootstrapped = true;
  registries.load("territories", territories as RegistryEntry[]);
  registries.load("landPolicies", landPolicies as RegistryEntry[]);
  registries.load("tradeMarkets", tradeMarkets as RegistryEntry[]);
  registries.load("forging", forging as RegistryEntry[]);
  registries.load("factions", factions as RegistryEntry[]);
  registries.load("decrees", decrees as RegistryEntry[]);
  registries.load("organizations", organizations as RegistryEntry[]);
  registries.load("stocks", stocks as RegistryEntry[]);
  registries.load("bonds", bonds as RegistryEntry[]);
  registries.load("quests", quests as RegistryEntry[]);
  registries.load("titles", titles as RegistryEntry[]);
  registries.load("rivals", rivals as RegistryEntry[]);
  registries.load("seasons", seasons as RegistryEntry[]);
  registries.load("socialActivities", socialActivities as RegistryEntry[]);
  registries.load("biomes", biomes as RegistryEntry[]);
  registries.load("adventures", adventures as RegistryEntry[]);
  registries.load("pets", pets as RegistryEntry[]);
  registries.load("races", races as RegistryEntry[]);
  registries.load("items", items as RegistryEntry[]);
  registries.load("events", events as RegistryEntry[]);
  registries.load("tiles", tiles as RegistryEntry[]);
  registries.load("backgrounds", backgrounds as RegistryEntry[]);
  registries.load("classes", classes as RegistryEntry[]);
  registries.load("traits", traits as RegistryEntry[]);
  registries.load("jobs", jobs as RegistryEntry[]);
  registries.load("rooms", rooms as RegistryEntry[]);
  registries.load("locations", locations as RegistryEntry[]);
  registries.load("enemies", enemies as RegistryEntry[]);
  registries.load("recipes", recipes as RegistryEntry[]);
  registries.load("mapSites", mapSites as RegistryEntry[]);
  registries.load("biomancy", biomancy as RegistryEntry[]);
  registries.load("assignments", assignments as RegistryEntry[]);
  registries.load("spells", spells as RegistryEntry[]);
  registries.load("enchants", enchants as RegistryEntry[]);
  registries.load("followers", followers as RegistryEntry[]);
  registries.load("townSites", townSites as RegistryEntry[]);
  registries.load("worldEvents", worldEvents as RegistryEntry[]);
  registries.load("weather", weather as RegistryEntry[]);
}
