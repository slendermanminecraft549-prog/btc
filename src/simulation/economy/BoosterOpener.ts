import { DAILY_SPECIAL_PACKS, type BoosterPackDef } from '../../data/boosters.data';
import { ALL_EQUIPMENT } from '../../data/itemsExtra.data';
import type { EquipmentDef, ItemRarity, ItemSetType, StageRewardItem } from '../../shared/types';

export const MAX_ARTILLERY_PER_PACK = 3;

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function isArtilleryItem(item: EquipmentDef): boolean {
  return item.weaponKind === 'artillery';
}

export function getRarityPool(setType: ItemSetType, rarity: ItemRarity): EquipmentDef[] {
  return ALL_EQUIPMENT.filter((it) => it.setType === setType && it.rarity === rarity);
}

/** Exact SWF BoosterPackScreen.InitDaily rotation for Pack of the Week and Pack of the Day. */
export function getTodaySpecialPacks(date: Date = new Date()): {
  dailyPack: BoosterPackDef;
  weeklyPack: BoosterPackDef;
} {
  const pool = [...DAILY_SPECIAL_PACKS];
  const month = date.getMonth();
  const weeklyIdx = month % 12;
  const weeklyPack = pool.splice(weeklyIdx, 1)[0];

  let dayOfYear = date.getDate();
  for (let i = 0; i < month; i += 1) {
    dayOfYear += DAYS_IN_MONTH[i];
  }
  const dailyPack = pool[dayOfYear % pool.length];
  return { dailyPack, weeklyPack };
}

interface RollState {
  artilleryBudget: number;
}

function rollQtyForItem(
  item: EquipmentDef,
  rarity: ItemRarity,
  total: number,
  remaining: number,
  state: RollState,
  rng: () => number,
): number {
  let qty = 0;
  if (isArtilleryItem(item)) {
    if (rarity === 'legendary') {
      qty = state.artilleryBudget > 0 ? 1 : 0;
    } else if (rarity === 'rare') {
      if (total <= 2) {
        qty = state.artilleryBudget > 0 ? 1 : 0;
      } else {
        qty = rng() <= 0.5 ? (state.artilleryBudget > 0 ? 1 : 0) : state.artilleryBudget > 1 ? 2 : 0;
      }
    } else {
      qty = state.artilleryBudget;
    }
    qty = Math.min(qty, remaining);
    if (qty > 0) state.artilleryBudget -= qty;
    return qty;
  }

  if (rarity === 'legendary') {
    qty = 1;
  } else if (rarity === 'rare') {
    qty = total <= 2 ? 1 : rng() <= 0.5 ? 1 : 2;
  } else if (rarity === 'uncommon') {
    qty = Math.max(1, Math.ceil(rng() * 6));
  } else {
    qty = Math.max(6, Math.ceil(rng() * 6 + 6));
  }
  return Math.min(qty, remaining);
}

function pushRolledItem(results: StageRewardItem[], itemId: string, qty: number): void {
  const existing = results.find((r) => r.itemId === itemId);
  if (existing) {
    existing.qty += qty;
  } else {
    results.push({ itemId, qty });
  }
}

function giveRandom(
  total: number,
  pool: EquipmentDef[],
  rarity: ItemRarity,
  results: StageRewardItem[],
  pickedIds: Set<string>,
  state: RollState,
  rng: () => number,
): void {
  if (total <= 0 || pool.length === 0) return;

  let remaining = total;
  let guard = 0;
  const maxGuard = total * 40 + 200;

  while (remaining > 0 && guard < maxGuard) {
    guard += 1;
    const idx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
    const item = pool[idx];

    if (pickedIds.has(item.id)) {
      const hasUnusedValid = pool.some(
        (cand) => !pickedIds.has(cand.id) && (!isArtilleryItem(cand) || state.artilleryBudget > 0),
      );
      if (hasUnusedValid) continue;
    }

    const qty = rollQtyForItem(item, rarity, total, remaining, state, rng);
    if (qty <= 0) continue;

    remaining -= qty;
    pickedIds.add(item.id);
    pushRolledItem(results, item.id, qty);
  }
}

/** Exact SWF BC_Game.BuyBoosterPack + GiveRandom algorithm. */
export function openBoosterPack(
  pack: BoosterPackDef,
  rng: () => number = Math.random,
): StageRewardItem[] {
  if (pack.fixedItems && pack.fixedItems.length > 0) {
    return pack.fixedItems.map((it) => ({ ...it }));
  }

  const results: StageRewardItem[] = [];
  const pickedIds = new Set<string>();
  const state: RollState = { artilleryBudget: MAX_ARTILLERY_PER_PACK };

  giveRandom(pack.nbCommon, getRarityPool(pack.setType, 'common'), 'common', results, pickedIds, state, rng);
  giveRandom(pack.nbUncommon, getRarityPool(pack.setType, 'uncommon'), 'uncommon', results, pickedIds, state, rng);
  giveRandom(pack.nbRare, getRarityPool(pack.setType, 'rare'), 'rare', results, pickedIds, state, rng);
  giveRandom(pack.nbLegendary, getRarityPool(pack.setType, 'legendary'), 'legendary', results, pickedIds, state, rng);

  return results;
}
