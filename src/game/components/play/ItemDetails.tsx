import { itemDetails } from "../../core/itemDetails";
import type { EstateState } from "../../core/estate";

const signed = (value: number) => value > 0 ? `+${value}` : String(value);

/** One presentation for shop stock, pack contents, potions and equipped gear. */
export function ItemDetails({ id, estate, quantity }: { id: string; estate?: EstateState; quantity?: number }) {
  const item = itemDetails(id, estate);
  const properties = [
    item.kind,
    item.gear ? item.grade : undefined,
    item.gear?.slot === "hand" ? "Hand" : item.gear?.slot === "offHand" ? "Off hand" : undefined,
    item.gear?.attack ? `Attack ${signed(item.gear.attack)}` : undefined,
    item.gear?.defense ? `Defense ${signed(item.gear.defense)}` : undefined,
    item.gear?.hp ? `Health ${signed(item.gear.hp)}` : undefined,
    item.battle?.hp ? `Journey: +${item.battle.hp} HP` : undefined,
    item.battle?.mp ? `Journey: +${item.battle.mp} MP` : undefined,
    item.battle?.revive ? `Revive: ${item.battle.revive} HP` : undefined,
    item.use?.energy ? `Energy ${signed(item.use.energy)}` : undefined,
    item.use?.stress ? `Stress ${signed(item.use.stress)}` : undefined,
    item.use?.cures ? `Cures ${item.use.cures === "*" ? "all conditions" : item.use.cures}` : undefined,
    item.use?.buff ? `${item.use.buff.ability} ${signed(item.use.buff.amount)} for ${item.use.buff.days} days` : undefined,
    item.teaches ? `Teaches ${item.teaches}` : undefined,
    ...item.enchantments,
  ].filter(Boolean);
  return (
    <div className="min-w-0 flex-1 break-words">
      <p className="text-sm text-foreground">{item.name}{quantity !== undefined && <span className="ml-1 text-muted-foreground">×{quantity}</span>}</p>
      {item.description && <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>}
      {properties.length > 0 && <p className="mt-1 text-xs text-muted-foreground">{properties.join(" · ")}</p>}
    </div>
  );
}