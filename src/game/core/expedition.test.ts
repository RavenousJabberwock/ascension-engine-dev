import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { newEstate } from "./estate";
import { prisonCapacity, sellPrisoner } from "./expedition";

bootstrapRegistries();
describe("captives", () => {
  it("cellar holds 1, each kennels level adds 3", () => {
    const e = newEstate(["a"]);
    expect(prisonCapacity(e)).toBe(1);
    expect(prisonCapacity({ ...e, rooms: { ...e.rooms, kennels: 2 } })).toBe(7);
  });
  it("selling a captive pays its value", () => {
    const e = { ...newEstate(["a"]), prisoners: [{ id: "p", enemyId: "bandit", name: "Bandit", value: 40, capturedDay: 1 }] };
    const r = sellPrisoner(e, "p");
    expect(typeof r !== "string" && r.gold).toBe(70);
  });
});
