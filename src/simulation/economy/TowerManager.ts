import type { BoosterPackDef } from '../../data/boosters.data';
import { getTowerFloorPointCap } from '../../data/tower.data';
import type {
  ArmyPreset,
  CampaignSaveV2,
  ItemSetType,
  OpponentArmySpec,
  SquadUnitEntry,
  TowerRewardSummary,
} from '../../shared/types';
import { computePresetTotalPoints } from './ArmyStringCodec';
import { openBoosterPack } from './BoosterOpener';
import { createCampaignEnemyFlag } from './FlagManager';
import { addInventoryItems } from './InventoryManager';
import { generateProceduralOpponent } from './ProceduralArmyGenerator';
import { grantCommanderHonor } from './RankSystem';

const TOWER_SETS: readonly ItemSetType[] = ['prime', 'expansion1', 'mythic'];

function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

export function ensureTowerState(save: CampaignSaveV2): number {
  if (typeof save.towerHighestFloor !== 'number' || save.towerHighestFloor < 0) {
    save.towerHighestFloor = 0;
  }
  return save.towerHighestFloor;
}

export function getTowerUnlockedFloor(save: CampaignSaveV2): number {
  return ensureTowerState(save) + 1;
}

function buildFallbackUnitOpponent(floor: number, pointCap: number): OpponentArmySpec {
  const unit: SquadUnitEntry = {
    id: `tower_f${floor}_guard`,
    name: 'Tower Guard',
    loadout: {
      creatureId: 'crt_human',
      weaponId: 'wpn_dagger',
      shieldId: null,
      armorId: 'arm_leather',
      specialId: null,
    },
    quantity: 1,
    squadIndex: 2,
    colPreference: 1,
    rowPreference: 0,
  };
  const preset: ArmyPreset = {
    name: `Tầng ${floor}`,
    squadSpeeds: ['SLOW', 'SLOW', 'SLOW', 'SLOW', 'SLOW'],
    squads: [[], [], [{ unitId: unit.id, col: 1, row: 0 }], [], []],
  };
  const totalPoints = computePresetTotalPoints(preset, [unit]);
  return {
    id: `tower_floor_${floor}`,
    name: preset.name,
    ownerName: `Thủ Tháp #${floor}`,
    rank: Math.min(20, floor),
    rankCount: 0,
    pointCap,
    totalPoints,
    wins: floor * 3,
    losses: 0,
    draws: 0,
    flag: createCampaignEnemyFlag(floor * 17 + 5),
    preset,
    units: [unit],
    source: 'tower',
  };
}

/**
 * Returns a deterministic, fixed random enemy formation for a given Challenge Tower floor.
 * Point cap scales unboundedly: floor * 100 (100 at Floor 1, 1000 at Floor 10, 1100 at Floor 11, ...).
 */
export function getTowerFloorOpponent(floor: number): OpponentArmySpec {
  const safeFloor = Math.max(1, Math.floor(floor));
  const pointCap = getTowerFloorPointCap(safeFloor);
  const rng = createSeededRng(safeFloor * 7919 + 104729);
  const tier = Math.min(20, safeFloor);
  const gen = generateProceduralOpponent(tier, pointCap, rng, true);

  if (gen.units.length === 0 || gen.totalPoints <= 0) {
    return buildFallbackUnitOpponent(safeFloor, pointCap);
  }
  return {
    ...gen,
    id: `tower_floor_${safeFloor}`,
    name: `Đội Hình Tầng ${safeFloor}`,
    ownerName: `Thủ Tháp #${safeFloor}`,
    pointCap,
    source: 'tower',
  };
}

export function buildTowerRewardPack(points: number, floor: number): BoosterPackDef {
  const safePts = Math.max(1, Math.round(points));
  const packValue = safePts * 10;
  const setType = TOWER_SETS[(Math.max(1, floor) - 1) % TOWER_SETS.length];

  const isGoldTier = packValue >= 10000;
  const scale = packValue / 10000;
  const nbLegendary = isGoldTier ? Math.max(1, Math.floor(scale)) : 0;
  const nbRare = isGoldTier
    ? Math.max(4, Math.round(4 * scale))
    : packValue >= 3000
      ? Math.max(1, Math.round((packValue - 2000) / 1800))
      : 0;
  const nbUncommon = isGoldTier
    ? Math.max(10, Math.round(10 * scale))
    : Math.min(20, Math.max(2, Math.round(packValue / 500)));
  const nbCommon = isGoldTier ? 0 : Math.max(6, Math.round(packValue * 0.035));

  return {
    id: `tower_pack_f${floor}_${packValue}`,
    swfId: isGoldTier ? 6 : 2,
    visualFrame: isGoldTier ? 7 : 3,
    setType,
    tier: isGoldTier ? 'gold' : packValue >= 3000 ? 'steel' : 'stone',
    format: 'booster',
    name: `Tower Pack (${packValue.toLocaleString()} G)`,
    cost: packValue,
    nbCommon,
    nbUncommon,
    nbRare,
    nbLegendary,
  };
}

export function applyTowerBattleOutcome(
  save: CampaignSaveV2,
  floor: number,
  floorPoints: number,
  outcome: 'victory' | 'defeat' | 'draw',
  rng: () => number = Math.random,
): {
  goldEarned: number;
  honorGained: number;
  commanderPromotedTo: number | null;
  towerReward: TowerRewardSummary | null;
} {
  const prevHighest = ensureTowerState(save);
  const safeFloor = Math.max(1, Math.floor(floor));
  const safePts = Math.max(1, Math.round(floorPoints));

  if (outcome !== 'victory') {
    const honorRes = grantCommanderHonor(save, 5);
    return {
      goldEarned: 0,
      honorGained: honorRes.honorGained,
      commanderPromotedTo: honorRes.commanderPromotedTo,
      towerReward: null,
    };
  }

  const isFirstClear = safeFloor > prevHighest;
  if (!isFirstClear) {
    return {
      goldEarned: 0,
      honorGained: 0,
      commanderPromotedTo: null,
      towerReward: null,
    };
  }

  save.towerHighestFloor = safeFloor;
  const goldEarned = safePts;
  save.gold += goldEarned;

  const pack = buildTowerRewardPack(safePts, safeFloor);
  const items = openBoosterPack(pack, rng);
  for (const item of items) {
    addInventoryItems(save.inventory, item.itemId, item.qty);
  }

  const honorRes = grantCommanderHonor(save, 15 + Math.min(35, safeFloor * 2));
  return {
    goldEarned,
    honorGained: honorRes.honorGained,
    commanderPromotedTo: honorRes.commanderPromotedTo,
    towerReward: {
      clearedFloor: safeFloor,
      floorPoints: safePts,
      packValue: pack.cost,
      pack,
      items,
    },
  };
}
