import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { registries } from "../registries/registry";
import { newEstate } from "./estate";
import { allOrganizations, organizationFavor, organizationRank } from "./organizations";
import { renown } from "./renown";
import { marketCsv, toCsv } from "./marketExports";
import type { Quest } from "./quests";
import { acceptQuest, claimQuest } from "./quests";
import { buyPrice } from "./livingWorld";
import { sellPrice } from "./estate";
bootstrapRegistries();
const claimed = (...ids: string[]) => Object.fromEntries(ids.map(id => [id, { acceptedDay: 1, claimedDay: 2 }]));
describe("guild advancement and exports", () => {
  it("awards favor only for claimed quests and grants ranks at 20 favor", () => {
    const e = newEstate([]), watch = allOrganizations().find(o => o.id === "watch");
    if (!watch) throw new Error("Missing Watch");
    expect(organizationFavor({ ...e, quests: { "sewer-contract": { acceptedDay: 1 } } }, "watch")).toBe(0);
    const done = { ...e, quests: claimed("sewer-contract") };
    expect(organizationFavor(done, "watch")).toBe(20);
    expect(organizationRank(done, watch)?.name).toBe("Deputy");
  });
  it("adds royal writ renown toward noble titles", () => {
    const e = newEstate([]);
    expect(renown({ ...e, quests: claimed("royal-writ") }) - renown({ ...e, quests: claimed("first-steps") })).toBe(80);
  });
  it("keeps quest favor references valid", () => {
    for (const q of registries.all<Quest>("quests")) for (const id of Object.keys(q.reward.favor ?? {})) expect(registries.get("organizations", id)).toBeDefined();
  });
  it("escapes CSV and exports current shop prices", () => {
    expect(toCsv([["=SUM(A1)", 'a"b']])).toBe('\uFEFF"\'=SUM(A1)","a""b"');
    expect(marketCsv(newEstate([]), "shop")).toContain("buy_gold");
    expect(marketCsv(newEstate([]), "securities")).toContain("SRC");
  });
  it("matches exported prices to the current shop and excludes empty inventory", () => {
    const e = { ...newEstate([]), inventory: { "bread-loaf": 2, trinket: 0 } };
    const row = marketCsv(e, "shop").split("\r\n").find(r => r.includes('"bread-loaf"'));
    expect(row?.endsWith(`"${buyPrice(e, "bread-loaf")}","${sellPrice("bread-loaf", e)}"`)).toBe(true);
    expect(marketCsv(e, "inventory")).not.toContain('"trinket"');
  });
  it("consumes deliveries and cannot duplicate guild favor after reload", () => {
    const e = acceptQuest({ ...newEstate([]), inventory: { "wild-herbs": 4 } }, "herbal-delivery");
    if (typeof e === "string") throw new Error(e);
    const done = claimQuest(e, "herbal-delivery");
    if (typeof done === "string") throw new Error(done);
    const restored = JSON.parse(JSON.stringify(done));
    expect(organizationFavor(restored, "arcanists")).toBe(20);
    expect(restored.inventory["wild-herbs"]).toBe(0);
    expect(typeof claimQuest(restored, "herbal-delivery")).toBe("string");
  });
  it("makes every top organizational position reachable through authored contracts", () => {
    const e = { ...newEstate([]), quests: claimed(...registries.all<Quest>("quests").map(q => q.id)) };
    for (const o of allOrganizations()) expect(organizationRank(e, o)?.name).toBe(o.ranks.at(-1)?.name);
  });
});
