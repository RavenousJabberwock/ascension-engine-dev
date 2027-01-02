import { describe, expect, it } from 'vitest';
import { bootstrapRegistries } from '../registries/bootstrap';
import { registries } from '../registries/registry';
import { createCharacter } from './entities';
import { endDay, newEstate, type EstateState } from './estate';
import { buyVessel } from './vessels';
import { boardPassage, advanceTravel, settlePortCargo, travelFor, type Passage } from './travel';
import { boardPortCargo, portCargoBlocked, portCargoQuote } from './portTrade';
import { buildSaveFile, exportToJson, importFromJson } from '../persistence/save';
import { initialGameState } from '../engine/types';
import { EXAMPLE_MOD, validateModPack } from './mods';
bootstrapRegistries();
const party = [createCharacter({ name: 'Freighter' }), createCharacter({ name: 'Mate' })];
/** No peril is rolled, so dates and payments stay exact. */
const calm = () => 1;
const ok = (e: EstateState | string) => { if (typeof e === 'string') throw Error(e); return e; };
const fresh = () => ({ ...newEstate(party.map(c => c.id)), gold: 10000 });
const owned = (id = 'harbour-sloop') => ok(buyVessel(fresh(), id));

describe('overseas freight', () => {
  it('keeps ordinary passengers independent of freight and ownership', () => {
    expect(portCargoBlocked(fresh(), 'pearl-cutter', 1)).toContain('Commission');
    expect(ok(boardPassage(fresh(), 'pearl-cutter', calm)).gold).toBe(9960);
  });
  it('enforces hold capacity, whole crates, the current port and one passage', () => {
    for (const n of [0, -1, 1.5, 13, NaN, Infinity]) expect(portCargoBlocked(owned(), 'pearl-cutter', n)).not.toBeNull();
    expect(portCargoBlocked(owned(), 'pearl-cutter', 12)).toBeNull();
    expect(portCargoBlocked(owned(), 'pearl-return', 1)).toContain('another region');
    expect(boardPortCargo(ok(boardPortCargo(owned(), 'pearl-cutter', 1, 0, calm)), 'pearl-cutter', 1)).toBe('A passage is already underway.');
  });
  it('charges cargo and crew together and uses the selected vessel’s capacity', () => {
    const e = owned();
    expect(portCargoQuote(e, 'pearl-cutter', 12)).toMatchObject({ cost: 144, revenue: 216, fare: 10, profit: 62, capacity: 12 });
    expect(ok(boardPortCargo(e, 'pearl-cutter', 12, 0, calm)).gold).toBe(8646);
    expect(portCargoBlocked({ ...e, gold: 150 }, 'pearl-cutter', 12)).toContain('together');
    expect(portCargoQuote(owned('deepwater-galleon'), 'pearl-cutter', 30)?.capacity).toBe(30);
    expect(portCargoBlocked(e, 'cloud-lark', 1)).toContain('Commission');
  });
  it('uses eight authored contracts, including free homebound cargo crossings', () => {
    for (const p of registries.all<Passage>('passages')) {
      expect(p.cargo?.unitRevenue).toBeGreaterThan(p.cargo?.unitCost ?? Infinity);
      expect(portCargoQuote(owned(), p.id, 1)?.name).toBe(p.cargo?.name);
    }
    const away = advanceTravel({ ...ok(boardPortCargo(owned(), 'pearl-cutter', 1, 0, calm)), day: 2 });
    expect(ok(boardPortCargo(away, 'pearl-return', 1, 0, calm)).gold).toBe(away.gold - 18);
  });
  it('caps the optional loading bonus and keeps skip identical to ordinary boarding', () => {
    expect(portCargoQuote(owned(), 'pearl-cutter', 12, 999)?.revenue).toBe(226);
    expect(portCargoQuote(owned(), 'pearl-cutter', 12, -1)?.revenue).toBe(216);
    expect(portCargoQuote(owned(), 'pearl-cutter', 12, NaN)?.revenue).toBe(216);
    expect(ok(boardPortCargo(owned(), 'pearl-cutter', 12, 0, calm)).travel).toEqual(ok(boardPortCargo(owned(), 'pearl-cutter', 12, 0, calm)).travel);
  });
  it('pays on arrival once and records cargo in passage history', () => {
    const e = ok(boardPortCargo(owned(), 'pearl-cutter', 12, 0, calm));
    expect(settlePortCargo(e)).toBe(e);
    const due = { ...e, day: 2 }, paid = settlePortCargo(due);
    expect(paid.gold).toBe(e.gold + 216);
    expect(settlePortCargo(paid)).toBe(paid);
    const arrived = advanceTravel(paid);
    expect(arrived.gold).toBe(paid.gold);
    expect(travelFor(arrived).history[0]?.cargo?.settledDay).toBe(2);
    expect(advanceTravel(arrived)).toBe(arrived);
  });
  it('locks contracts across reloads and later definition changes', () => {
    const e = ok(boardPortCargo(owned(), 'pearl-cutter', 12, 5, calm));
    const save = buildSaveFile(initialGameState, party, null, e.day, { estate: e, partyIds: party.map(c => c.id) });
    const restored = importFromJson(exportToJson(save)).estate;
    expect(restored).toEqual(e);
    const original = registries.get<Passage>('passages', 'pearl-cutter');
    if (!original) throw Error('missing passage');
    try {
      registries.load('passages', [{ ...original, cargo: { name: 'Changed', unitCost: 1, unitRevenue: 1 } }]);
      expect(advanceTravel({ ...e, day: 2 }).gold).toBe(e.gold + 226);
    } finally { registries.load('passages', [original]); }
  });
  it('pays freight before a due loan while completing normal dawn and arrival', () => {
    let e = ok(boardPortCargo(owned(), 'pearl-cutter', 12, 0, calm));
    e = { ...e, gold: 0, lending: { history: [], loan: { principal: 50, owed: 100, takenDay: 1, dueDay: 2, lastDay: 1, rate: 0.01 } } };
    const dawn = endDay(e, party).estate;
    expect(dawn.lending?.repaid).toBe(1);
    expect(dawn.lending?.defaults ?? 0).toBe(0);
    expect(dawn.travel?.regionId).toBe('tideglass');
    expect(dawn.travel?.history[0]?.cargo?.settledDay).toBe(2);
    expect(dawn.day).toBe(2);
  });
  it('accepts old mod vessel and passage definitions without new optional fields', () => {
    const v = registries.get('vessels', 'harbour-sloop'), p = registries.get('passages', 'pearl-cutter');
    if (!v || !p) throw Error('missing content');
    const { cargoCapacity: _cap, ...oldV } = v, { cargo: _cargo, ...oldP } = p;
    expect(validateModPack({ ...EXAMPLE_MOD, registries: { vessels: [{ ...oldV, id: 'legacy-vessel' }], passages: [{ ...oldP, id: 'legacy-route' }] } }).registries).toBeDefined();
  });
});
