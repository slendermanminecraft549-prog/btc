import {
  DEFAULT_STARTER_FLAG_IDS,
  FLAG_COLOR_PALETTE,
  FLAG_PARTS,
  getFlagPartById,
  getFlagPartsByLayer,
} from '../../data/flags.data';
import type { CampaignSaveV2, FlagPartDef, PlayerFlagConfig } from '../../shared/types';
import { CRAFT_MAX_POINTS } from './CraftManager';
import { getLoadoutItemIds } from './InventoryManager';

const VALID_HEX = new Set(FLAG_COLOR_PALETTE.map((c) => c.hex));
const ENEMY_FOND_TINTS = ['#7a1f1f', '#5c1919', '#6e2c14', '#4d1f54', '#263345', null];

export function createDefaultFlag(): PlayerFlagConfig {
  return {
    fondId: 0,
    symbole2Id: 44,
    symbole1Id: 22,
    fondTint: null,
    symbole2Tint: null,
    symbole1Tint: null,
  };
}

export function countDistinctOwnedItems(save: CampaignSaveV2): number {
  const ids = new Set<string>();
  for (const [id, qty] of Object.entries(save.inventory)) {
    if (qty > 0) ids.add(id);
  }
  for (const u of save.units) {
    for (const id of getLoadoutItemIds(u.loadout)) {
      ids.add(id);
    }
  }
  return ids.size;
}

export function isPartRequirementMet(
  part: FlagPartDef,
  clearedCount: number,
  bestSurvivalWave: number,
  ownedDistinct: number,
): boolean {
  if (part.unlockKind === 'starter') return true;
  if (part.unlockKind === 'campaign') return clearedCount >= part.unlockReq;
  if (part.unlockKind === 'survival') return bestSurvivalWave >= part.unlockReq;
  return ownedDistinct >= part.unlockReq;
}

export function syncUnlockedFlags(save: CampaignSaveV2): number[] {
  const set = new Set<number>(DEFAULT_STARTER_FLAG_IDS);
  if (Array.isArray(save.unlockedFlagIds)) {
    for (const id of save.unlockedFlagIds) {
      if (getFlagPartById(id)) set.add(id);
    }
  }

  const clearedCount = save.completedStages.length;
  const bestWave = save.bestSurvivalWave ?? 0;
  const distinct = countDistinctOwnedItems(save);
  const prevSet = new Set(save.unlockedFlagIds ?? DEFAULT_STARTER_FLAG_IDS);
  const newlyUnlocked: number[] = [];

  for (const part of FLAG_PARTS) {
    if (isPartRequirementMet(part, clearedCount, bestWave, distinct)) {
      if (!prevSet.has(part.id)) newlyUnlocked.push(part.id);
      set.add(part.id);
    }
  }

  save.unlockedFlagIds = Array.from(set).sort((a, b) => a - b);
  return newlyUnlocked;
}

function sanitizeTint(tint: string | null | undefined): string | null {
  return tint && VALID_HEX.has(tint) ? tint : null;
}

export function ensureSaveFlagState(save: CampaignSaveV2): void {
  save.craftPoints = Math.max(0, Math.min(CRAFT_MAX_POINTS, Math.floor(save.craftPoints ?? 0)));
  syncUnlockedFlags(save);

  const def = createDefaultFlag();
  const raw = save.flag;
  if (!raw || typeof raw !== 'object') {
    save.flag = def;
    return;
  }

  const unlocked = new Set(save.unlockedFlagIds ?? DEFAULT_STARTER_FLAG_IDS);
  const fond = getFlagPartById(raw.fondId);
  const sym2 = getFlagPartById(raw.symbole2Id);
  const sym1 = getFlagPartById(raw.symbole1Id);

  save.flag = {
    fondId: fond?.layer === 'fond' && unlocked.has(fond.id) ? fond.id : def.fondId,
    symbole2Id: sym2?.layer === 'symbole2' && unlocked.has(sym2.id) ? sym2.id : raw.symbole2Id === null ? null : def.symbole2Id,
    symbole1Id: sym1?.layer === 'symbole1' && unlocked.has(sym1.id) ? sym1.id : raw.symbole1Id === null ? null : def.symbole1Id,
    fondTint: sanitizeTint(raw.fondTint),
    symbole2Tint: sanitizeTint(raw.symbole2Tint),
    symbole1Tint: sanitizeTint(raw.symbole1Tint),
  };
}

export function isFlagPartUnlocked(save: CampaignSaveV2, partId: number): boolean {
  if (!Array.isArray(save.unlockedFlagIds)) {
    return DEFAULT_STARTER_FLAG_IDS.includes(partId);
  }
  return save.unlockedFlagIds.includes(partId);
}

export function updatePlayerFlag(
  save: CampaignSaveV2,
  next: PlayerFlagConfig,
): { ok: boolean; reason?: string } {
  ensureSaveFlagState(save);
  const unlocked = new Set(save.unlockedFlagIds ?? DEFAULT_STARTER_FLAG_IDS);

  const fond = getFlagPartById(next.fondId);
  if (!fond || fond.layer !== 'fond' || !unlocked.has(fond.id)) {
    return { ok: false, reason: 'Fond locked or invalid' };
  }
  if (next.symbole2Id !== null) {
    const s2 = getFlagPartById(next.symbole2Id);
    if (!s2 || s2.layer !== 'symbole2' || !unlocked.has(s2.id)) {
      return { ok: false, reason: 'Symbole2 locked or invalid' };
    }
  }
  if (next.symbole1Id !== null) {
    const s1 = getFlagPartById(next.symbole1Id);
    if (!s1 || s1.layer !== 'symbole1' || !unlocked.has(s1.id)) {
      return { ok: false, reason: 'Symbole1 locked or invalid' };
    }
  }

  save.flag = {
    fondId: fond.id,
    symbole2Id: next.symbole2Id,
    symbole1Id: next.symbole1Id,
    fondTint: sanitizeTint(next.fondTint),
    symbole2Tint: sanitizeTint(next.symbole2Tint),
    symbole1Tint: sanitizeTint(next.symbole1Tint),
  };
  return { ok: true };
}

export function createCampaignEnemyFlag(stageId: number): PlayerFlagConfig {
  const idx = Math.max(0, Math.floor(stageId) - 1);
  const fonds = getFlagPartsByLayer('fond');
  const sym2s = getFlagPartsByLayer('symbole2');
  const sym1s = getFlagPartsByLayer('symbole1');

  return {
    fondId: fonds[(idx + 3) % fonds.length].id,
    symbole2Id: sym2s[(idx + 2) % sym2s.length].id,
    symbole1Id: sym1s[(idx + 5) % sym1s.length].id,
    fondTint: ENEMY_FOND_TINTS[idx % ENEMY_FOND_TINTS.length],
    symbole2Tint: '#b83232',
    symbole1Tint: '#f5f2dc',
  };
}
