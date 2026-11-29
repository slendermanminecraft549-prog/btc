import type { UnitLoadout } from '../../shared/types';
import { sanitizeLoadout } from '../units/EquipmentStats';

export function getLoadoutItemIds(loadout: UnitLoadout): string[] {
  const clean = sanitizeLoadout(loadout);
  const ids = [clean.creatureId, clean.weaponId, clean.shieldId, clean.armorId, clean.specialId];
  return ids.filter((id): id is string => Boolean(id));
}

export function addInventoryItems(
  inventory: Record<string, number>,
  itemId: string,
  qty: number,
): void {
  if (qty <= 0) return;
  inventory[itemId] = (inventory[itemId] ?? 0) + qty;
}

export function consumeLoadoutFromInventory(
  inventory: Record<string, number>,
  loadout: UnitLoadout,
  quantity: number,
): boolean {
  const ids = getLoadoutItemIds(loadout);
  for (const id of ids) {
    if ((inventory[id] ?? 0) < quantity) return false;
  }
  for (const id of ids) {
    inventory[id] = (inventory[id] ?? 0) - quantity;
    if (inventory[id] <= 0) delete inventory[id];
  }
  return true;
}

export function returnLoadoutToInventory(
  inventory: Record<string, number>,
  loadout: UnitLoadout,
  quantity: number,
): void {
  const ids = getLoadoutItemIds(loadout);
  for (const id of ids) {
    addInventoryItems(inventory, id, quantity);
  }
}

export function getMaxQuantityForLoadout(
  inventory: Record<string, number>,
  loadout: UnitLoadout,
  refundLoadout?: UnitLoadout,
  refundQty = 0,
): number {
  const pool: Record<string, number> = { ...inventory };
  if (refundLoadout && refundQty > 0) {
    returnLoadoutToInventory(pool, refundLoadout, refundQty);
  }

  const ids = getLoadoutItemIds(loadout);
  if (ids.length === 0) return 0;

  let minAvail = Infinity;
  for (const id of ids) {
    minAvail = Math.min(minAvail, pool[id] ?? 0);
  }
  return Number.isFinite(minAvail) ? Math.max(0, minAvail) : 0;
}
