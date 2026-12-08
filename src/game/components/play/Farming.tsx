import { useState } from "react";
import { Sprout, Bird, Apple, Carrot, ShoppingBasket, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EstateState } from "../../core/estate";
import { upgradeRoom, upgradeCost } from "../../core/estate";
import { registries } from "../../registries/registry";
import { farmingFor, farms, farmSpace, farmBlocked, investFarm, farmQuote, sellFarmHarvest } from "../../core/farming";
import { BiomeArt } from "./WorldAtlas";

const categories = ["All", "Animals", "Fruit", "Vegetables", "Trade crops"];
const categoryIcons = { Animals: Bird, Fruit: Apple, Vegetables: Carrot, "Trade crops": Sprout };
export function Farming({ estate, update }: { estate: EstateState; update: (e: EstateState | string) => void }) {
  const [category, setCategory] = useState("All");
  const state = farmingFor(estate);
  const totals = Object.values(state.holdings).reduce((s, h) => ({ invested: s.invested + h.invested, revenue: s.revenue + h.revenue, upkeep: s.upkeep + h.upkeepPaid }), { invested: 0, revenue: 0, upkeep: 0 });
  return <section className="mt-5 min-w-0">
    <BiomeArt biomeId="marches" className="mb-4 aspect-[5/1] w-full" />
    <div className="flex flex-wrap gap-x-8 gap-y-2 border-y border-border py-4 text-sm"><span>Invested <strong>{totals.invested}g</strong></span><span>Sales <strong>{totals.revenue}g</strong></span><span>Running costs <strong>{totals.upkeep}g</strong></span><span>Net return <strong>{totals.revenue - totals.invested - totals.upkeep}g</strong></span></div>
    <div className="my-4 flex flex-wrap gap-4">{["crop-farm", "pasture"].map((id) => {
      const room = registries.get("rooms", id); if (!room) return null;
      const space = farmSpace(estate, id), level = estate.rooms[id] ?? 0;
      return <div key={id} className="flex flex-wrap items-center gap-3 text-sm"><span>{room.name} · {space.used}/{space.capacity} plots</span><Button size="sm" variant="outline" disabled={level >= Number(room["maxLevel"]) || estate.gold < upgradeCost(room, level)} onClick={() => update(upgradeRoom(estate, id))}><Plus />{level ? "Expand" : "Build"} · {upgradeCost(room, level)}g</Button></div>;
    })}</div>
    <div role="group" aria-label="Farm categories" className="mb-4 flex flex-wrap gap-2">{categories.map((name) => <Button size="sm" key={name} variant={name === category ? "default" : "outline"} aria-pressed={name === category} onClick={() => setCategory(name)}>{name}</Button>)}</div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{farms().filter((f) => category === "All" || f.category === category).map((f) => {
      const h = state.holdings[f.id], blocked = farmBlocked(estate, f.id), quote = farmQuote(estate, f);
      const Icon = categoryIcons[f.category as keyof typeof categoryIcons] ?? Sprout;
      return <article key={f.id} className="flex min-w-0 flex-col rounded-md border border-border bg-card p-4"><div className="flex items-center gap-2 text-primary"><Icon className="h-5 w-5 shrink-0" /><h2 className="text-lg">{f.name}</h2></div><p className="mt-2 flex-1 text-sm text-muted-foreground">{f.description}</p><dl className="my-3 space-y-1 text-sm"><div>Yield: {f.yield} {f.product} every {f.days} days per plot</div><div>Running cost: {f.upkeep}g/day per plot</div><div>Today's buyer: {quote}g per unit</div>{h && <><div>{h.count} plots · next harvest day {h.nextDay}</div><div>Stored: {h.stock} · sales {h.revenue}g · costs {h.invested + h.upkeepPaid}g</div></>}</dl><div className="flex flex-wrap gap-2"><Button size="sm" variant="secondary" disabled={Boolean(blocked)} title={blocked ?? f.name} onClick={() => update(investFarm(estate, f.id))}><Plus />{h ? "Add plot" : "Invest"} · {f.cost}g</Button>{h && <Button size="sm" disabled={h.stock < 1} onClick={() => update(sellFarmHarvest(estate, f.id))}><ShoppingBasket />Sell harvest · {h.stock * quote}g</Button>}</div>{blocked && <p className="mt-2 text-xs text-muted-foreground">{blocked}</p>}</article>;
    })}</div>
    <div className="mt-6 border-t border-border pt-4"><h2 className="text-lg text-primary">Farm ledger</h2>{state.history.length ? <ul className="mt-2 space-y-2 text-sm text-muted-foreground">{state.history.slice(0, 12).map((entry, i) => <li key={i}>Day {entry.day} · {entry.text}</li>)}</ul> : <p className="mt-2 text-sm text-muted-foreground">No farm investments yet.</p>}</div>
  </section>;
}