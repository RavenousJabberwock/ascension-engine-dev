import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EstateState } from "../../core/estate";
import { marketCsv, type MarketExport } from "../../core/marketExports";
import { deliverFile } from "../../persistence/download";

export function MarketExports({ estate, exchange = false }: { estate: EstateState; exchange?: boolean }) {
  const options: { kind: MarketExport; label: string }[] = exchange
    ? [{ kind: "securities", label: "Quotes & portfolio CSV" }, { kind: "history", label: "Price history CSV" }]
    : [{ kind: "shop", label: "Shop prices CSV" }, { kind: "inventory", label: "Inventory CSV" }];
  return <div className="my-4 flex flex-wrap gap-2">{options.map(o => <Button key={o.kind} variant="outline" size="sm" onClick={() => {
    const blob = new Blob([marketCsv(estate, o.kind)], { type: "text/csv;charset=utf-8" });
    void deliverFile(blob, `ascension-forge-${o.kind}-day-${estate.day}.csv`);
  }}><Download size={15} />{o.label}</Button>)}</div>;
}