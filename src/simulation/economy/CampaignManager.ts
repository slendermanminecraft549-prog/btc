import { CHAPTER_MAX_STAGE, getNextStageInChapter } from '../../data/campaign.data';
import { getBoosterPackById, type BoosterPackDef } from '../../data/boosters.data';
import { getEquipment } from '../../data/itemsExtra.data';
import { t } from '../../i18n';
import { ensureArenaState } from './ArenaManager';
import { openBoosterPack } from './BoosterOpener';
import { ensureChapterProgress, syncLegacyHighestStage } from './CampaignProgressHelper';
import { consumeInventoryForCraft, craftItemFromMeter, type ConsumeCraftResult, type CraftRollResult } from './CraftManager';
import { DEFEAT_CONSOLATION_GOLD, GRINDING_GOLD_REWARD } from './DailyRewardManager';
import { ensureSaveFlagState, syncUnlockedFlags, updatePlayerFlag } from './FlagManager';
import type {
  ActStageDef, CampaignSaveV2, PlacedSquadUnit, PlayerFlagConfig,
  SquadSpeed, StageRewardItem, UnitLoadout,
} from '../../shared/types';
import {
  cycleSquadSpeed,
  moveUnitToSquad,
  removeAllUnitsFromArmy,
  removeUnitFromArmy,
  saveUnitInArmy,
  switchArmyPreset,
} from './ArmyBuilder';
import { addInventoryItems } from './InventoryManager';
import {
  ensureSaveArmies, getActiveArmy,
  placeUnitInSquadCell, removeUnitAtSquadCell, resetActiveArmySquads,
} from './SquadGridPlacer';

export function createInitialSaveV2(): CampaignSaveV2 {
  const save: CampaignSaveV2 = {
    version: 2,
    gold: 120,
    highestUnlockedStage: 1,
    chapterUnlockedStage: { 1: 1, 2: 1, 3: 1 },
    completedStages: [],
    inventory: { crt_human: 6, wpn_dagger: 6, wpn_broadsword: 3, shd_wooden: 6, arm_leather: 6 },
    squadSpeeds: ['SLOW', 'SLOW', 'HOLD', 'HOLD', 'HOLD'],
    units: [{
      id: 'unit_starter_pike',
      name: 'Giáo Thủ Đế Quốc',
      loadout: { creatureId: 'crt_human', weaponId: 'wpn_pike', shieldId: null, armorId: 'arm_leather', specialId: null },
      quantity: 6,
      squadIndex: 0,
      rowPreference: 0,
    }],
    bestSurvivalWave: 0,
    craftPoints: 0,
  };
  ensureSaveArmies(save);
  ensureSaveFlagState(save);
  return save;
}

export interface StageVictoryGrant {
  goldEarned: number;
  itemsGranted: StageRewardItem[];
  unlockedStage: number | null;
  firstClear: boolean;
  isGrinding: boolean;
  isEndAct: boolean;
  endActFrame: number | null;
}

export interface SurvivalResultGrant {
  reachedWave: number;
  wavesCleared: number;
  goldEarned: number;
  isNewRecord: boolean;
  bestWave: number;
  victory: boolean;
}

export class CampaignManager {
  private save: CampaignSaveV2;

  constructor(initial?: CampaignSaveV2) {
    this.save = initial ? structuredClone(initial) : createInitialSaveV2();
    ensureSaveArmies(this.save);
    ensureChapterProgress(this.save);
    ensureSaveFlagState(this.save);
    ensureArenaState(this.save);
  }

  public getSave(): CampaignSaveV2 {
    return structuredClone(this.save);
  }

  public mutate<T>(fn: (save: CampaignSaveV2) => T): T {
    const res = fn(this.save);
    ensureArenaState(this.save);
    return res;
  }

  public reset(): void {
    this.save = ensureArenaState(createInitialSaveV2());
  }

  public selectArmyPreset(armyIndex: number): void {
    switchArmyPreset(this.save, armyIndex);
  }

  public renameActiveArmy(newName: string): void {
    const clean = newName.trim().slice(0, 22);
    if (!clean) return;
    getActiveArmy(this.save).name = clean;
  }

  public resetActiveArmy(): void {
    resetActiveArmySquads(this.save);
  }

  public placeUnitCell(
    squadIndex: number,
    unitId: string,
    col: 0 | 1 | 2,
    row: number,
  ): { ok: boolean; reason?: string } {
    return placeUnitInSquadCell(this.save, squadIndex, unitId, col, row);
  }

  public removeUnitCell(squadIndex: number, col: number, row: number): PlacedSquadUnit | null {
    return removeUnitAtSquadCell(this.save, squadIndex, col, row);
  }

  public cycleSpeed(squadIndex: number): SquadSpeed {
    return cycleSquadSpeed(this.save, squadIndex);
  }

  public saveUnit(draft: {
    id?: string;
    name: string;
    loadout: UnitLoadout;
    quantity: number;
    squadIndex: number | null;
    rowPreference?: number;
  }): { ok: boolean; reason?: string; unitId?: string } {
    return saveUnitInArmy(this.save, draft);
  }

  public deleteUnit(unitId: string): boolean {
    return removeUnitFromArmy(this.save, unitId);
  }

  public deleteAllUnits(): number {
    return removeAllUnitsFromArmy(this.save);
  }

  public moveUnitSquad(
    unitId: string,
    targetSquadIndex: number | null,
    colPreference?: 0 | 1 | 2,
  ): { ok: boolean; reason?: string } {
    return moveUnitToSquad(this.save, unitId, targetSquadIndex, colPreference);
  }

  public sellInventoryItem(itemId: string, qty = 1): { ok: boolean; goldGained?: number } {
    const avail = this.save.inventory[itemId] ?? 0;
    if (avail < qty || qty <= 0) return { ok: false };
    const def = getEquipment(itemId);
    const prices: Record<string, number> = { legendary: 60, epic: 35, rare: 20, uncommon: 12, common: 6 };
    const unitGold = prices[def?.rarity ?? 'common'] ?? 6;
    this.save.inventory[itemId] = avail - qty;
    if (this.save.inventory[itemId] <= 0) delete this.save.inventory[itemId];
    const goldGained = unitGold * qty;
    this.save.gold += goldGained;
    return { ok: true, goldGained };
  }

  public applyStageVictory(stage: ActStageDef): StageVictoryGrant {
    const firstClear = !this.save.completedStages.includes(stage.id);
    const goldEarned = firstClear ? stage.goldReward : GRINDING_GOLD_REWARD;
    this.save.gold += goldEarned;

    const itemsGranted: StageRewardItem[] = [];
    if (firstClear) {
      this.save.completedStages.push(stage.id);
      for (const reward of stage.itemRewards) {
        addInventoryItems(this.save.inventory, reward.itemId, reward.qty);
        itemsGranted.push({ ...reward });
      }
    }

    let unlockedStage: number | null = null;
    const prog = ensureChapterProgress(this.save);
    if (stage.chapterStage >= prog[stage.chapter] && stage.chapterStage < CHAPTER_MAX_STAGE[stage.chapter]) {
      prog[stage.chapter] = stage.chapterStage + 1;
      unlockedStage = getNextStageInChapter(stage)?.id ?? null;
    }
    syncLegacyHighestStage(this.save);
    syncUnlockedFlags(this.save);
    return {
      goldEarned, itemsGranted, unlockedStage, firstClear, isGrinding: !firstClear,
      isEndAct: Boolean(stage.isEndAct), endActFrame: stage.endActFrame ?? null,
    };
  }

  public applyStageDefeat(conceded = false): number {
    if (conceded) return 0;
    this.save.gold += DEFEAT_CONSOLATION_GOLD;
    return DEFEAT_CONSOLATION_GOLD;
  }

  public applySurvivalResult(reachedWave: number, victory: boolean): SurvivalResultGrant {
    const safeWave = Math.max(1, Math.floor(reachedWave));
    const wavesCleared = victory ? safeWave : Math.max(0, safeWave - 1);
    const goldEarned = safeWave <= 1 && !victory ? 0 : safeWave * 100;
    this.save.gold += goldEarned;

    const prevBest = this.save.bestSurvivalWave ?? 0;
    const bestWave = Math.max(prevBest, safeWave);
    const isNewRecord = safeWave > prevBest && (safeWave > 1 || victory);
    this.save.bestSurvivalWave = bestWave;
    syncUnlockedFlags(this.save);

    return { reachedWave: safeWave, wavesCleared, goldEarned, isNewRecord, bestWave, victory };
  }

  public buyBoosterPack(
    packId: string,
    rng: () => number = Math.random,
  ): { ok: boolean; reason?: string; items?: StageRewardItem[]; pack?: BoosterPackDef } {
    const pack = getBoosterPackById(packId);
    if (!pack) return { ok: false, reason: t('sim.errPackNotFound') };
    if (!this.save.cheatUnlimitedGold && this.save.gold < pack.cost) return { ok: false, reason: t('sim.errNoGold') };

    if (!this.save.cheatUnlimitedGold) this.save.gold -= pack.cost;
    const rolled = openBoosterPack(pack, rng);
    for (const entry of rolled) {
      addInventoryItems(this.save.inventory, entry.itemId, entry.qty);
    }
    syncUnlockedFlags(this.save);

    return { ok: true, items: rolled, pack };
  }

  public consumeForCraft(itemId: string, qty: number): ConsumeCraftResult {
    return consumeInventoryForCraft(this.save, itemId, qty);
  }

  public craftFromMeter(rng: () => number = Math.random): CraftRollResult {
    const res = craftItemFromMeter(this.save, rng);
    if (res.ok) syncUnlockedFlags(this.save);
    return res;
  }

  public savePlayerFlag(flag: PlayerFlagConfig): { ok: boolean; reason?: string } {
    return updatePlayerFlag(this.save, flag);
  }
}
