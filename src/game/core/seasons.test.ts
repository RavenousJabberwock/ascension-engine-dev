import { describe, it, expect, beforeAll } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { seasonFor, seasonYear, seasonMultiplier } from "./seasons";
beforeAll(() => bootstrapRegistries());
describe("seasons", () => {
  it("cycles every 7 days through four seasons into a new year", () => {
    expect(seasonFor(1)?.id).toBe("spring");
    expect(seasonFor(8)?.id).toBe("summer");
    expect(seasonFor(22)?.id).toBe("winter");
    expect(seasonFor(29)?.id).toBe("spring");
    expect(seasonYear(29)).toBe(2);
  });
  it("winter raises goods prices by 30%", () => {
    expect(seasonMultiplier(22, "goods")).toBe(1.3);
    expect(seasonMultiplier(1, "weapon")).toBe(1);
  });
});
