import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { registries } from "../registries/registry";
import { newEstate } from "./estate";
import { allOrganizations, organizationFavor, organizationRank } from "./organizations";
import { renown } from "./renown";
import { marketCsv, toCsv } from "./marketExports";
import type { Quest } from "./quests";
bootstrapRegistries();
const claimed = (...ids: string[]) => Object.fromEntries(ids.map(id => [id, { acceptedDay: 1, claimedDay: 2 }]));
describe("guild advancement and exports", () => {
  it("awards favor only for claimed quests and grants ranks at 20 favor", () => {
    const e = newEstate([]), watch = allOrganizations().find(o => o.id === "watch")!;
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
});
