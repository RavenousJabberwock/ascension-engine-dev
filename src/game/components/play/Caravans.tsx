import { useState } from "react";
import { Download, Truck, ArrowRight, Shield, Swords } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Character } from "../../core/entities";
import type { EstateState } from "../../core/estate";
import { allTradeMarkets, caravanState, caravanRoute, tradeQuote, caravanBlocked, dispatchCaravan, CARAVAN_ENERGY, CARAVAN_ESCORT_ENERGY, CARAVAN_LIMIT, caravanRisk, caravanPremium, settleEscortedCaravan, tradeRank, tradeRankName, tradeReputation } from "../../core/caravans";
import { registries } from "../../registries/registry";
import { toCsv } from "../../core/marketExports";
import { deliverFile } from "../../persistence/download";
import { ItemDetails } from "./ItemDetails";

const field = "w-full min-w-0 rounded-md border border-border bg-background p-2 text-sm text-foreground";
const marketName = (id: string) => registries.get("tradeMarkets", id)?.name ?? id;

export function Caravans({ estate, active, update, defend }: { estate: EstateState; active: Character; update: (e: EstateState | string) => void; defend: (orderId: number) => void }) {
  const markets = allTradeMarkets();
  const [sourceId, setSource] = useState("ironvale");
  const [destinationId, setDestination] = useState("greenmere");
  const [itemId, setItem] = useState("clockwork-parts");
  const [quantity, setQuantity] = useState(5);
  const [insured, setInsured] = useState(false);
  const [escorted, setEscorted] = useState(false);
  const state = caravanState(estate);
  const items = [...new Set(markets.flatMap(m => Object.keys(m.offers)))];
  const route = caravanRoute(sourceId, destinationId);
  const source = tradeQuote(estate, sourceId, itemId), destination = tradeQuote(estate, destinationId, itemId);
  const blocked = caravanBlocked(estate, active, sourceId, destinationId, itemId, quantity, insured, escorted);
  const premium = caravanPremium((source?.ask ?? 0) * quantity, insured);
  const cost = (source?.ask ?? 0) * quantity + (route?.fee ?? 0) + premium;
  const revenue = (destination?.bid ?? 0) * quantity;
  const profit = revenue - cost;
  const exportQuotes = () => {
    const rows: (string | number)[][] = [["game_day", "market_id", "market", "item_id", "item", "ask_gold", "bid_gold", "available_units"]];
    for (const market of markets) for (const id of items) {
      const q = tradeQuote(estate, market.id, id);
      if (q) rows.push([estate.day, market.id, market.name, id, registries.get("items", id)?.name ?? id, q.ask, q.bid, q.supply]);
    }
    void deliverFile(new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }), `ascension-forge-regional-trade-day-${estate.day}.csv`);
  };

  return <div className="mt-6 space-y-8">
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl text-primary">Regional quotations <span className="text-sm text-muted-foreground">· Day {estate.day}</span></h2>
        <Button variant="outline" size="sm" onClick={exportQuotes}><Download />Regional prices CSV</Button>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {markets.map(m => <div key={m.id} className="border-l-2 border-primary/40 pl-3">
          <h3 className="text-foreground">{m.name}</h3><p className="mt-1 text-xs text-muted-foreground">{m.description}</p>
          <p className="mt-2 text-xs text-primary">{tradeRankName(estate, m.id)} · {tradeReputation(estate, m.id)} completed deliveries</p>
          <p className="mt-1 text-xs text-muted-foreground">Every 3 deliveries raises your rank: +1% bids and +2 daily supply per rank, up to rank 5.</p>
        </div>)}
      </div>
      <div className="mt-4 overflow-x-auto rounded-md border border-border">
        <table className="w-full min-w-[660px] text-left text-sm">
          <thead className="bg-secondary text-secondary-foreground"><tr><th className="p-3">Cargo</th>{markets.map(m => <th key={m.id} className="p-3 font-normal">{m.name}<span className="block text-xs text-muted-foreground">Buy / sell · stock</span></th>)}</tr></thead>
          <tbody>{items.map(id => <tr key={id} className="border-t border-border"><td className="p-3 text-foreground">{registries.get("items", id)?.name}</td>{markets.map(m => {
            const q = tradeQuote(estate, m.id, id);
            return <td key={m.id} className="p-3 tabular-nums">{q ? <>{q.ask}g / {q.bid}g <span className="block text-xs text-muted-foreground">{q.supply} available</span></> : "—"}</td>;
          })}</tr>)}</tbody>
        </table>
      </div>
    </section>

    <section className="border-t border-border pt-6">
      <h2 className="flex items-center gap-2 text-xl text-primary"><Truck />Commission a caravan</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <label className="min-w-0 text-xs text-muted-foreground">Buy at<select className={`${field} mt-1`} value={sourceId} onChange={e => setSource(e.target.value)}>{markets.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
        <label className="min-w-0 text-xs text-muted-foreground">Sell at<select className={`${field} mt-1`} value={destinationId} onChange={e => setDestination(e.target.value)}>{markets.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
        <label className="min-w-0 text-xs text-muted-foreground">Commodity<select className={`${field} mt-1`} value={itemId} onChange={e => setItem(e.target.value)}>{items.map(id => <option key={id} value={id}>{registries.get("items", id)?.name}</option>)}</select></label>
        <label className="min-w-0 text-xs text-muted-foreground">Cargo units<input className={`${field} mt-1`} type="number" min={1} max={20} step={1} value={Number.isNaN(quantity) ? "" : quantity} onChange={e => setQuantity(e.target.valueAsNumber)} /></label>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
        <span className="text-destructive">Ambush risk: {Math.round(caravanRisk(sourceId, destinationId) * 100)}% · half the cargo lost, rounded up</span>
        <label className="flex items-center gap-2"><input type="checkbox" checked={insured} onChange={e => setInsured(e.target.checked)} />Cargo insurance · {premium}g</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={escorted} onChange={e => setEscorted(e.target.checked)} /><Shield size={16} />{active.name} escorts · +{CARAVAN_ESCORT_ENERGY} energy</label>
        <span className="text-xs text-muted-foreground">An escorted ambush becomes a turn-based battle on arrival. Victory saves all cargo; retreat or defeat keeps the usual losses. Insurance premium: 10% of cargo purchase cost, rounded up.</span>
      </div>
      <div className="mt-4"><ItemDetails id={itemId} estate={estate} /></div>
      {route && source && destination && Number.isSafeInteger(quantity) && quantity > 0 && <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
        <div><dt className="text-xs text-muted-foreground">Cargo + freight + insurance</dt><dd className="mt-1 tabular-nums">{cost}g <span className="text-xs text-muted-foreground">({route.fee}g freight)</span></dd></div>
        <div><dt className="text-xs text-muted-foreground">Arrival</dt><dd className="mt-1">Day {estate.day + route.days} · {route.days} {route.days === 1 ? "day" : "days"}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Estimated sale · safe arrival</dt><dd className="mt-1 tabular-nums">{revenue}g</dd></div>
        <div><dt className="text-xs text-muted-foreground">Estimated net · safe arrival</dt><dd className={`mt-1 tabular-nums ${profit >= 0 ? "text-primary" : "text-destructive"}`}>{profit >= 0 ? "+" : ""}{profit}g</dd></div>
      </dl>}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button disabled={Boolean(blocked)} onClick={() => update(dispatchCaravan(estate, active, sourceId, destinationId, itemId, quantity, insured, Math.random, escorted))}><Truck />Dispatch {escorted ? "escorted " : ""}caravan</Button>
        <span className="text-xs text-muted-foreground">{active.name} · {CARAVAN_ENERGY + (escorted ? CARAVAN_ESCORT_ENERGY : 0)} total energy · {state.orders.length}/{CARAVAN_LIMIT} caravans on the road</span>
      </div>
      {blocked && <p role="status" className="mt-2 text-sm text-muted-foreground">{blocked}</p>}
    </section>

    <section className="border-t border-border pt-6">
      <h2 className="text-xl text-primary">On the road</h2>
      {state.orders.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">No cargo in transit.</p> : <div className="mt-3 grid gap-3 md:grid-cols-2">{state.orders.map(o => <article key={o.id} className="rounded-md border border-border p-4">
        <p className="text-xs text-muted-foreground">Caravan #{o.id} · arrives Day {o.arrivesDay}</p>
        <div className="mt-2"><ItemDetails id={o.itemId} quantity={o.quantity} estate={estate} /></div>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{marketName(o.sourceId)}<ArrowRight size={14} />{marketName(o.destinationId)}</p>
        <p className="mt-2 text-sm">{o.cost + o.fee + (o.insurancePremium ?? 0)}g committed · estimated sale {o.expectedRevenue}g</p>
        <p className="mt-2 text-xs text-muted-foreground">{Math.round((o.risk ?? 0) * 100)}% ambush risk · {(o.insurancePremium ?? 0) > 0 ? `insured (${o.insurancePremium}g premium)` : "uninsured"}{o.escortId ? " · personally escorted" : ""}</p>
        {o.ambushPending && <div className="mt-3 border-t border-destructive pt-3"><p className="text-sm text-destructive">Ambush! {o.lostUnits ?? 0} units at risk. Win to save the whole shipment.</p><div className="mt-2 flex flex-wrap gap-2"><Button size="sm" onClick={() => defend(o.id)}><Swords />Defend cargo</Button><Button size="sm" variant="outline" onClick={() => update(settleEscortedCaravan(estate, o.id, "yield"))}>Yield to raiders</Button></div></div>}
      </article>)}</div>}
    </section>
    <section className="border-t border-border pt-6">
      <h2 className="text-xl text-primary">Trade ledger <span className="text-sm text-muted-foreground">· realized net {state.history.reduce((sum, o) => sum + o.profit, 0)}g</span></h2>
      {state.history.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">No completed deliveries.</p> : <ul className="mt-3 divide-y divide-border">{state.history.map(o => <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
        <div><p>#{o.id} · {o.quantity}× {registries.get("items", o.itemId)?.name}</p><p className="text-xs text-muted-foreground">Day {o.settledDay} · {marketName(o.destinationId)} · sold {o.revenue}g · cost {o.cost + o.fee + (o.insurancePremium ?? 0)}g</p><p className="text-xs text-muted-foreground">{o.escortOutcome === "victory" ? "Ambush repelled · all cargo saved" : (o.lostUnits ?? 0) > 0 ? `Ambushed · ${o.lostUnits} units lost${o.escortOutcome ? ` · escort ${o.escortOutcome === "yield" ? "yielded" : "defeated"}` : ""}` : "Safe arrival"} · insurance paid {o.reimbursement ?? 0}g</p></div>
        <span className={`tabular-nums ${o.profit >= 0 ? "text-primary" : "text-destructive"}`}>{o.profit >= 0 ? "+" : ""}{o.profit}g net</span>
      </li>)}</ul>}
    </section>
  </div>;
}