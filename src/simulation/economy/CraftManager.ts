import { ALL_EQUIPMENT, getEquipment } from '../../data/itemsExtra.data';
import type { CampaignSaveV2, CraftTier, EquipmentDef, ItemRarity } from '../../shared/types';
import { addInventoryItems } from './InventoryManager';

export const CRAFT_MAX_POINTS = 10000;

export const CRAFT_THRESHOLDS = {
  common: 100,
  uncommon: 1000,
  rare: 6500,
  legendary: 9850,
} as const;

export const CRAFT_CONSUME_VALUE: Record<ItemRarity, number> = {
  common: 75,
  uncommon: 400,
  rare: 2000,
  epic: 3500,
  legendary: 3500,
};

export function getItemCraftValue(item: EquipmentDef): number {
  return CRAFT_CONSUME_VALUE[item.rarity] ?? 75;
}

export function getCraftTierForPoints(points: number): CraftTier | null {
  if (points >= CRAFT_THRESHOLDS.legendary) return 'legendary';
  if (points >= CRAFT_THRESHOLDS.rare) return 'rare';
  if (points >= CRAFT_THRESHOLDS.uncommon) return 'uncommon';
  if (points >= CRAFT_THRESHOLDS.common) return 'common';
  return null;
}

export function getCraftPoolForTier(tier: CraftTier): EquipmentDef[] {
  return ALL_EQUIPMENT.filter((it) => it.rarity === tier);
}

export interface ConsumeCraftResult {
  ok: boolean;
  reason?: string;
  pointsGained?: number;
  totalPoints?: number;
}

export function consumeInventoryForCraft(
  save: CampaignSaveV2,
  itemId: string,
  qty: number,
): ConsumeCraftResult {
  const safeQty = Math.floor(qty);
  if (safeQty <= 0) return { ok: false, reason: 'Invalid quantity' };
  const avail = save.inventory[itemId] ?? 0;
  if (avail < safeQty) return { ok: false, reason: 'Not enough items' };
  const def = getEquipment(itemId);
  if (!def) return { ok: false, reason: 'Item not found' };

  const prev = Math.max(0, Math.min(CRAFT_MAX_POINTS, save.craftPoints ?? 0));
  if (prev >= CRAFT_MAX_POINTS) return { ok: false, reason: 'Meter full' };

  save.inventory[itemId] = avail - safeQty;
  if (save.inventory[itemId] <= 0) delete save.inventory[itemId];

  const rawGain = getItemCraftValue(def) * safeQty;
  const nextPoints = Math.min(CRAFT_MAX_POINTS, prev + rawGain);
  save.craftPoints = nextPoints;
  return { ok: true, pointsGained: nextPoints - prev, totalPoints: nextPoints };
}

export interface CraftRollResult {
  ok: boolean;
  reason?: string;
  tier?: CraftTier;
  item?: EquipmentDef;
  qty?: number;
}

export function craftItemFromMeter(
  save: CampaignSaveV2,
  rng: () => number = Math.random,
): CraftRollResult {
  const pts = Math.max(0, Math.min(CRAFT_MAX_POINTS, save.craftPoints ?? 0));
  const tier = getCraftTierForPoints(pts);
  if (!tier) return { ok: false, reason: 'Insufficient craft points' };

  const pool = getCraftPoolForTier(tier);
  if (pool.length === 0) return { ok: false, reason: 'Empty craft pool' };

  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)));
  const item = pool[idx];
  addInventoryItems(save.inventory, item.id, 1);
  save.craftPoints = 0;

  return { ok: true, tier, item, qty: 1 };
}
