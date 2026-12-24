import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EstateState } from "../../core/estate";
import type { Character } from "../../core/entities";
import { householdCsv } from "../../core/householdCsv";
import { deliverFile } from "../../persistence/download";

/** The one household roster export, reused wherever the roster is managed. */
export function HouseholdExport({ estate, party, known, className }: { estate: EstateState; party: Character[]; known: Record<string, Character>; className?: string }) {
  return (
    <Button variant="outline" size="sm" {...(className ? { className } : {})} onClick={() => {
      const blob = new Blob([householdCsv(estate, party, known)], { type: "text/csv;charset=utf-8" });
      void deliverFile(blob, `ascension-forge-household-day-${estate.day}.csv`);
    }}><Download size={15} />Household roster CSV</Button>
  );
}
