import { registries } from "../registries/registry";
import type { EstateState } from "./estate";
import { refugeKnown } from "./refuge";

export function atlasDestinations(biomeId = "all", kind = "all", search = "", estate?: EstateState) {
  const query = search.trim().toLowerCase();
  return registries.all("adventures").filter((site) =>
    refugeKnown(estate, site) &&
    (biomeId === "all" || (site["biome"] ?? "marches") === biomeId) &&
    (kind === "all" || site["kind"] === kind) &&
    (!query || `${site.name} ${site.description ?? ""} ${registries.get("biomes", String(site["biome"] ?? "marches"))?.name ?? ""}`.toLowerCase().includes(query))
  );
}