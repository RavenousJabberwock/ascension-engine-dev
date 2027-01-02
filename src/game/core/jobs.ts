/** Rules every way of doing a town job shares: the ordinary roll, the mini-game and the turn battle. */
import type { RegistryEntry } from "../registries/registry";
import type { Character } from "./entities";
import type { EstateState } from "./estate";
import { recordExchangeAction } from "./exchange";
import { runModScripts } from "./mods";

/** Why this character cannot take the job now, or null. Battle-only fitness checks stay with the battle. */
export function jobBlocked(e: EstateState, c: Character, job: RegistryEntry | undefined): string | null {
  if (!job) return "That job is not on offer.";
  if ((e.energy[c.id] ?? 0) < Number(job["energy"])) return `${c.name} is too tired.`;
  return null;
}
/** Shared completion: a finished job moves the exchange and fires job-completion mod scripts exactly once. */
export function completeJob(e: EstateState, party: Character[], succeeded: boolean) {
  return runModScripts("onJobComplete", succeeded ? recordExchangeAction(e, "job") : e, party);
}
