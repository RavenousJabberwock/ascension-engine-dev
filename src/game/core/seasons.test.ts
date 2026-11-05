import { describe, it, expect, beforeAll } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { seasonFor, seasonYear, seasonMultiplier, daysLeftInSeason } from "./seasons";
beforeAll(() => bootstrapRegistries());
describe("seasons", () => {
  it("keeps each season for 90 days and starts a new year after 360 days", () => {
    expect(seasonFor(1)?.id).toBe("spring");
    expect(seasonFor(90)?.id).toBe("spring");
    expect(daysLeftInSeason(1)).toBe(90);
    expect(daysLeftInSeason(90)).toBe(1);
    expect(seasonFor(91)?.id).toBe("summer");
    expect(seasonFor(181)?.id).toBe("autumn");
    expect(seasonFor(271)?.id).toBe("winter");
    expect(seasonFor(360)?.id).toBe("winter");
    expect(seasonFor(361)?.id).toBe("spring");
    expect(seasonYear(361)).toBe(2);
  });
  it("winter raises goods prices by 30%", () => {
    expect(seasonMultiplier(271, "goods")).toBe(1.3);
    expect(seasonMultiplier(1, "weapon")).toBe(1);
  });
});
