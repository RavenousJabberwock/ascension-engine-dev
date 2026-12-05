import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { registries } from "../registries/registry";
import { buildCharacter, defaultDraft } from "./creation";
import { buy, newEstate, train } from "./estate";
import { brew, brewChance } from "./alchemy";
import { forgeEquipment } from "./forging";
import { trainPet } from "./pets";
import { buyPrice } from "./livingWorld";

bootstrapRegistries();
const c = buildCharacter(defaultDraft("avatar"), "avatar");
const estate = () => ({ ...newEstate([c.id]), gold: 1000, rooms: { laboratory: 5 }, inventory: { "clockwork-parts": 10 } });

describe("optional activity challenges", () => {
  it("normal and skipped purchases cost the same; successful haggling only changes price", () => {
    const e = estate();
    const normal = buy(e, "iron-dagger"), skip = buy(e, "iron-dagger", 0), played = buy(e, "iron-dagger", 25);
    if (typeof normal === "string" || typeof skip === "string" || typeof played === "string") throw new Error("Purchase failed");
    expect(normal.gold).toBe(skip.gold);
    expect(played.gold - normal.gold).toBe(Math.floor(buyPrice(e, "iron-dagger") * 0.1));
    expect(played.inventory).toEqual(normal.inventory);
  });
  it("forging without a challenge still produces the same gear; playing adds five XP", () => {
    const e = estate();
    const normal = forgeEquipment(e, c, "forge-dagger");
    const played = forgeEquipment(e, c, "forge-dagger", 25);
    if (typeof normal === "string" || typeof played === "string") throw new Error("Forge failed");
    expect(played.estate).toEqual(normal.estate);
    expect(played.character.classes["warrior"]?.xp).toBe((normal.character.classes["warrior"]?.xp ?? 0) + 5);
  });
  it("pet training remains available without playing and skipping gives the ordinary fifteen XP", () => {
    const e = { ...estate(), pets: [{ id: "pet", name: "Test pet", speciesId: "ember-fox", level: 1, xp: 0, evolved: false }] };
    const normal = trainPet(e, "pet"), skip = trainPet(e, "pet", 0), played = trainPet(e, "pet", 25);
    if (typeof normal === "string" || typeof skip === "string" || typeof played === "string") throw new Error("Training failed");
    expect(skip).toEqual(normal);
    expect(normal.pets?.[0]?.xp).toBe(15);
    expect(played.pets?.[0]?.xp).toBe(20);
    expect(played.gold).toBe(normal.gold);
  });
  it("ability training still raises the ability normally without playing", () => {
    const e = estate();
    const normal = train(e, c, "might"), skip = train(e, c, "might", 0);
    if (typeof normal === "string" || typeof skip === "string") throw new Error("Training failed");
    expect(skip).toEqual(normal);
    expect(normal.character.abilities.might).toBe(c.abilities.might + 1);
  });
  it("brewing is optional and preserves ingredient costs with or without the bonus", () => {
    const recipe = registries.all("recipes")[0];
    if (!recipe) throw new Error("Missing recipe");
    const e = { ...estate(), inventory: { ...recipe["ingredients"] as Record<string, number> } };
    const roll = () => Math.min(98, brewChance(c, recipe) + 1) / 100;
    const normal = brew(e, c, recipe, roll), skip = brew(e, c, recipe, roll, 0), played = brew(e, c, recipe, roll, 25);
    if (typeof normal === "string" || typeof skip === "string" || typeof played === "string") throw new Error("Brewing failed");
    expect(skip).toEqual(normal);
    expect(played.estate.inventory[String(recipe["output"])]).toBe(1);
    expect(normal.estate.inventory[String(recipe["output"])]).toBeUndefined();
    expect(played.estate.energy).toEqual(normal.estate.energy);
  });
});