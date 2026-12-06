import { describe, it, expect } from 'vitest';
import { bootstrapRegistries } from '../registries/bootstrap';
import { createCharacter } from './entities';
import { newEstate, type EstateState } from './estate';
import { advanceTavern, playTavern, settleTavern, tavernAccess, tavernFor } from './tavern';
import { buildSaveFile, exportToJson, importFromJson } from '../persistence/save';
import { initialGameState } from '../engine/types';
bootstrapRegistries();
const c = { ...createCharacter({ name: 'Gambler' }), age: 25 };
const base = (): EstateState => ({ ...newEstate([c.id]), day: 3, gold: 1000 });
const invited = () => advanceTavern(base(), () => 0);
function estate(r: EstateState | string): EstateState { if (typeof r === 'string') throw new Error(r); return r; }
describe('invitation-only tavern', () => {
  it('keeps entry invitation-only and draws occasional invitations at dawn', () => {
    expect(tavernAccess(base())).toContain('Invitation only');
    expect(advanceTavern(base(), () => 0.9).tavern?.invitation).toBeUndefined();
    expect(invited().tavern?.invitation).toEqual({ expiresDay: 4, roundsLeft: 3 });
    expect(advanceTavern({ ...base(), day: 2 }, () => 0).tavern?.invitation).toBeUndefined();
  });
  it('does not reroll a checked day', () => {
    const e = advanceTavern(base(), () => 0.9);
    expect(advanceTavern(e, () => 0)).toBe(e);
  });
  it('limits an invitation to three wagers and expires it', () => {
    let e = invited(); for (let i = 0; i < 3; i++) e = estate(playTavern(e, c, 'copper-cups', 0, () => 0.99));
    expect(playTavern(e, c, 'copper-cups')).toContain('spent');
    expect(e.gold).toBe(925);
    expect(tavernAccess({ ...invited(), day: 5 })).toContain('Invitation only');
  });
  it('allows normal play without a mini-game and pays a rare jackpot', () => {
    const e = estate(playTavern(invited(), c, 'wyrms-hoard', 0, () => 0));
    expect(e.gold).toBe(3750);
    expect(e.tavern?.net).toBe(2750);
    expect(e.tavern?.demand).toEqual({ amount: 1375, dueDay: 6 });
    expect(playTavern(e, c, 'copper-cups')).toContain('collectors');
  });
  it('repeated wins attract underworld demands even below the profit threshold', () => {
    let e = invited(); for (let i = 0; i < 3; i++) e = estate(playTavern(e, c, 'copper-cups', 0, () => 0));
    expect(e.tavern?.heat).toBe(60);
    expect(e.tavern?.demand?.amount).toBe(50);
  });
  it('caps the optional advantage at five percentage points', () => {
    expect(estate(playTavern(invited(), c, 'wyrms-hoard', 999, () => 0.16)).gold).toBe(750);
    expect(estate(playTavern(invited(), c, 'wyrms-hoard', 25, () => 0.14)).gold).toBe(3750);
  });
  it('blocks unaffordable stakes, children, and travelling gamblers', () => {
    expect(playTavern({ ...invited(), gold: 24 }, c, 'copper-cups')).toContain('Needs 25g');
    expect(playTavern(invited(), { ...c, age: 10 }, 'copper-cups')).toContain('adult');
    expect(tavernAccess({ ...invited(), travel: { regionId: 'tideglass-isles', visited: ['tideglass-isles'], history: [] } })).toContain('home town');
  });
  it('settles demands once without taking estate assets', () => {
    const won = estate(playTavern(invited(), c, 'wyrms-hoard', 0, () => 0));
    const paid = estate(settleTavern(won));
    expect(paid.gold).toBe(2375);
    expect(paid.tavern?.demand).toBeUndefined();
    expect(settleTavern(paid)).toContain('No underworld demand');
    expect(paid.inventory).toEqual(won.inventory);
    expect(settleTavern({ ...won, gold: 0 })).toContain('Needs 1375g');
  });
  it('collects only available gold at deadline, closes the claim, and bans for seven days', () => {
    const won = estate(playTavern(invited(), c, 'wyrms-hoard', 0, () => 0));
    const e = advanceTavern({ ...won, day: 6, gold: 200 }, () => 0);
    expect(e.gold).toBe(0);
    expect(e.tavern?.bannedUntil).toBe(13);
    expect(e.tavern?.demand).toBeUndefined();
    expect(advanceTavern({ ...e, day: 7, gold: 100 }, () => 0).gold).toBe(100);
    expect(advanceTavern({ ...e, day: 12 }, () => 0).tavern?.invitation).toBeUndefined();
    expect(advanceTavern({ ...e, day: 13 }, () => 0).tavern?.invitation).toBeDefined();
  });
  it('cools attention and preserves invitations, outcomes and demands in saves', () => {
    const e = estate(playTavern(invited(), c, 'wyrms-hoard', 0, () => 0));
    const restored = importFromJson(exportToJson(buildSaveFile(initialGameState, [c], null, e.day, { estate: e, partyIds: [c.id] })));
    expect(restored.estate?.tavern).toEqual(e.tavern);
    expect(advanceTavern({ ...e, day: 4 }, () => 1).tavern?.heat).toBe(15);
    expect(tavernFor(base()).net).toBe(0);
  });
});
