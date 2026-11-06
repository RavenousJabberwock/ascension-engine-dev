import { describe, it, expect, beforeAll } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { newEstate, type EstateState } from "./estate";
import { advanceWeather, currentWeather, weatherDanger, weatherMultiplier } from "./weather";
import { priceMultiplier } from "./livingWorld";

beforeAll(() => bootstrapRegistries());

describe("weather", () => {
  it("draws weather weighted by season with an injected random", () => {
    const e = newEstate(["a"]); // day 1 = spring
    // Spring weights: clear 5, rain 4, storm 1 -> 0.8 * 10 = 8 lands on storm.
    const next = advanceWeather(e, () => 0.8);
    expect(currentWeather(next)?.id).toBe("storm");
    expect(next.weather?.day).toBe(1);
  });

  it("never draws snow in spring or a heatwave in winter", () => {
    const spring = newEstate(["a"]);
    for (const r of [0, 0.2, 0.5, 0.9, 0.999]) {
      expect(advanceWeather(spring, () => r).weather?.id).not.toBe("snow");
    }
    const winter: EstateState = { ...newEstate(["a"]), day: 271 };
    for (const r of [0, 0.2, 0.5, 0.9, 0.999]) {
      expect(advanceWeather(winter, () => r).weather?.id).not.toBe("heatwave");
    }
  });

  it("draws once per day and keeps the saved weather on reload", () => {
    const e = advanceWeather(newEstate(["a"]), () => 0.8);
    const again = advanceWeather(e, () => 0);
    expect(again.weather?.id).toBe("storm");
    expect(again).toBe(e);
  });

  it("loads older saves with no weather and starts drawing at dawn", () => {
    const e = newEstate(["a"]);
    delete e.weather;
    expect(currentWeather(e)).toBeUndefined();
    expect(weatherMultiplier(e, "goods")).toBe(1);
    expect(weatherDanger(e)).toBe(0);
    expect(advanceWeather(e, () => 0).weather?.id).toBe("clear");
  });

  it("storms raise prices and expedition danger", () => {
    const stormy = advanceWeather(newEstate(["a"]), () => 0.8);
    expect(weatherMultiplier(stormy, "goods")).toBe(1.15);
    expect(weatherDanger(stormy)).toBe(2);
    // priceMultiplier stacks weather with season and regional conditions.
    expect(priceMultiplier(stormy, "bread-loaf")).toBeCloseTo(1.15, 5);
  });
});
