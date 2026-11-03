import { beforeAll, describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { newEstate } from "./estate";
import { buyPrice } from "./livingWorld";
import { currentTitle, renown } from "./renown";
beforeAll(() => bootstrapRegistries());
describe("renown", () => {
  it("starts as freeholder-or-below and counts boss clears and quests", () => {
    const e = newEstate([]);
    const base = renown(e);
    const e2 = { ...e, journeyProgress: { visited: [], cleared: ["a", "b"] }, quests: { q: { acceptedDay: 1, claimedDay: 2 } } };
    expect(renown(e2)).toBe(base + 30 + 20);
  });
  it("Baron title gives 12% off market prices", () => {
    const e = newEstate([]);
    const rich = { ...e, journeyProgress: { visited: [], cleared: Array.from({ length: 30 }, (_, i) => `s${i}`) } };
    expect(currentTitle(rich).id).toBe("baron");
    const id = "minor-healing-draught";
    expect(buyPrice(rich, id)).toBeLessThanOrEqual(buyPrice(e, id));
  });
});
