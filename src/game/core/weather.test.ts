import { describe, it, expect, beforeAll } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { newEstate, type EstateState } from "./estate";
import { advanceWeather, currentWeather, weatherDanger, weatherMultiplier } from "./weather";
import { priceMultiplier } from "./livingWorld";

beforeAll(() => bootstrapRegistries());

/** A day-1 estate with no weather drawn yet, as an older save would look. */
const undrawn = (): EstateState => {
  const e = newEstate(["a"]);
  delete e.weather;
  return e;
};

describe("weather", () => {
  it("gives a new estate day-1 weather immediately", () => {
    const e = newEstate(["a"]);
    expect(e.weather?.day).toBe(1);
    expect(currentWeather(e)).toBeDefined();
  });

  it("draws weather weighted by season with an injected random", () => {
    // Spring weights: clear 5, rain 4, storm 1 -> 0.8 * 10 = 8 lands on storm.
    const next = advanceWeather(undrawn(), () => 0.8);
    expect(currentWeather(next)?.id).toBe("storm");
    expect(next.weather?.day).toBe(1);
  });

  it("never draws snow in spring or a heatwave in winter", () => {
    for (const r of [0, 0.2, 0.5, 0.9, 0.999]) {
      expect(advanceWeather(undrawn(), () => r).weather?.id).not.toBe("snow");
    }
    const winter: EstateState = { ...undrawn(), day: 271 };
    for (const r of [0, 0.2, 0.5, 0.9, 0.999]) {
      expect(advanceWeather(winter, () => r).weather?.id).not.toBe("heatwave");
    }
  });

  it("draws once per day and keeps the saved weather on reload", () => {
    const e = advanceWeather(undrawn(), () => 0.8);
    const again = advanceWeather(e, () => 0);
    expect(again.weather?.id).toBe("storm");
    expect(again).toBe(e);
  });

  it("loads older saves with no weather and starts drawing at dawn", () => {
    const e = undrawn();
    expect(currentWeather(e)).toBeUndefined();
    expect(weatherMultiplier(e, "goods")).toBe(1);
    expect(weatherDanger(e)).toBe(0);
    expect(advanceWeather(e, () => 0).weather?.id).toBe("clear");
  });

  it("storms raise prices and expedition danger", () => {
    const stormy = advanceWeather(undrawn(), () => 0.8);
    expect(weatherMultiplier(stormy, "goods")).toBe(1.15);
    expect(weatherDanger(stormy)).toBe(2);
    // priceMultiplier stacks weather with season and regional conditions.
    expect(priceMultiplier(stormy, "bread-loaf")).toBeCloseTo(1.15, 5);
  });
});
