import { registries } from "../registries/registry";

export function atlasDestinations(biomeId = "all", kind = "all", search = "") {
  const query = search.trim().toLowerCase();
  return registries.all("adventures").filter((site) =>
    (biomeId === "all" || (site["biome"] ?? "marches") === biomeId) &&
    (kind === "all" || site["kind"] === kind) &&
    (!query || `${site.name} ${site.description ?? ""} ${registries.get("biomes", String(site["biome"] ?? "marches"))?.name ?? ""}`.toLowerCase().includes(query))
  );
}