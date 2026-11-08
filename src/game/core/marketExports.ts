import { registries } from "../registries/registry";
import { sellPrice, type EstateState } from "./estate";
import { buyPrice } from "./livingWorld";
import { allStocks, exchangeFor } from "./exchange";

export type MarketExport = "shop" | "inventory" | "securities" | "history";
// Escape quotes and separators, and neutralize spreadsheet formulas in modded names.
export function toCsv(rows: (string | number)[][]): string {
  return "\uFEFF" + rows.map(row => row.map(value => {
    const raw = String(value);
    const safe = typeof value === "string" && /^[\s]*[=+\-@]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replaceAll('"', '""')}"`;
  }).join(",")).join("\r\n");
}
export function marketCsv(e: EstateState, kind: MarketExport): string {
  if (kind === "shop" || kind === "inventory") {
    const items = kind === "shop" ? registries.all("items").filter(i => i["sold"]) : Object.entries(e.inventory).filter(([, n]) => n > 0).map(([id]) => registries.get("items", id) ?? { id, name: id });
    return toCsv([
      ["game_day", "item_id", "name", "kind", "grade", "shop_supply", "owned_quantity", "buy_gold", "sell_gold"],
      ...items.map(i => [e.day, i.id, i.name, String(i["kind"] ?? ""), String(i["grade"] ?? "standard"), i["sold"] ? "unlimited" : "not sold", e.inventory[i.id] ?? 0, buyPrice(e, i.id), sellPrice(i.id, e)]),
    ]);
  }
  const x = exchangeFor(e);
  if (kind === "history") return toCsv([
    ["game_day", "symbol", "company", "closing_gold"],
    ...allStocks().flatMap(s => (x.quotes[s.id]?.history ?? []).map(q => [q.day, s.symbol, s.name, q.price])),
  ]);
  return toCsv([
    ["game_day", "quote_day", "symbol", "company", "price_gold", "previous_gold", "owned_shares", "cost_basis_gold", "market_value_gold", "weekly_dividend_per_share_gold"],
    ...allStocks().map(s => { const q = x.quotes[s.id], h = x.holdings[s.id]; return [e.day, x.lastDay, s.symbol, s.name, q?.price ?? s.basePrice, q?.previous ?? s.basePrice, h?.shares ?? 0, h?.cost ?? 0, (h?.shares ?? 0) * (q?.price ?? s.basePrice), s.dividend]; }),
  ]);
}