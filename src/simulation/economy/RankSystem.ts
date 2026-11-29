import {
  getCommanderRankForHonor,
  PVP_METER_MAX,
  PVP_METER_MIN,
  PVP_RANK_MAX,
  PVP_RANK_MIN,
} from '../../data/ranking.data';
import type {
  ArmyPvpStats,
  CampaignSaveV2,
  RankChangeSummary,
} from '../../shared/types';
import { ARMY_PRESET_COUNT } from './SquadGridPlacer';

export function createDefaultArmyPvpStats(): ArmyPvpStats[] {
  return Array.from({ length: ARMY_PRESET_COUNT }, (_, idx) => ({
    armyIndex: idx,
    activated: idx === 0 || idx === 4,
    wins: 0,
    losses: 0,
    draws: 0,
    rank: 1,
    rankCount: 0,
  }));
}

export function ensureSaveRankingState(save: CampaignSaveV2): CampaignSaveV2 {
  if (!save.playerName || !save.playerName.trim()) {
    save.playerName = 'Commander';
  }
  if (typeof save.honorPoints !== 'number' || Number.isNaN(save.honorPoints)) {
    save.honorPoints = 0;
  }
  const expectedCmdRank = getCommanderRankForHonor(save.honorPoints).id;
  if (typeof save.commanderRankId !== 'number' || save.commanderRankId < expectedCmdRank) {
    save.commanderRankId = expectedCmdRank;
  }

  const defaults = createDefaultArmyPvpStats();
  if (!Array.isArray(save.armyPvpStats) || save.armyPvpStats.length !== ARMY_PRESET_COUNT) {
    const prev = Array.isArray(save.armyPvpStats) ? save.armyPvpStats : [];
    save.armyPvpStats = defaults.map((def, idx) => normalizeArmyStats(prev[idx] ?? def, idx));
  } else {
    save.armyPvpStats = save.armyPvpStats.map((entry, idx) => normalizeArmyStats(entry, idx));
  }
  return save;
}

function normalizeArmyStats(entry: Partial<ArmyPvpStats>, idx: number): ArmyPvpStats {
  const rank = Math.max(PVP_RANK_MIN, Math.min(PVP_RANK_MAX, Math.round(entry.rank ?? 1)));
  const rawCount = Math.round(entry.rankCount ?? 0);
  const rankCount = Math.max(PVP_METER_MIN, Math.min(PVP_METER_MAX, rawCount));
  return {
    armyIndex: idx,
    activated: typeof entry.activated === 'boolean' ? entry.activated : idx === 0 || idx === 4,
    wins: Math.max(0, Math.floor(entry.wins ?? 0)),
    losses: Math.max(0, Math.floor(entry.losses ?? 0)),
    draws: Math.max(0, Math.floor(entry.draws ?? 0)),
    rank,
    rankCount,
  };
}

export function getArmyPvpStats(save: CampaignSaveV2, armyIndex: number): ArmyPvpStats {
  ensureSaveRankingState(save);
  const safeIdx = Math.max(0, Math.min(ARMY_PRESET_COUNT - 1, armyIndex));
  return save.armyPvpStats![safeIdx];
}

export function toggleArmyActivated(save: CampaignSaveV2, armyIndex: number): boolean {
  const stats = getArmyPvpStats(save, armyIndex);
  stats.activated = !stats.activated;
  return stats.activated;
}

export function resetArmyPvpStats(save: CampaignSaveV2, armyIndex: number): ArmyPvpStats {
  const stats = getArmyPvpStats(save, armyIndex);
  stats.wins = 0;
  stats.losses = 0;
  stats.draws = 0;
  stats.rank = 1;
  stats.rankCount = 0;
  return stats;
}

export function computeRankedMatchGoldReward(
  rank: number,
  outcome: 'victory' | 'defeat' | 'draw',
): number {
  const clampedRank = Math.max(PVP_RANK_MIN, Math.min(PVP_RANK_MAX, Math.round(rank)));
  const baseReward = Math.round(100 + clampedRank * 25);
  return outcome === 'victory' ? Math.floor(baseReward * 2) : baseReward;
}

// Authentic SWF EndGameScreen::SuccessLoadMyArmy progression logic
export function applyPvpMatchOutcome(
  save: CampaignSaveV2,
  armyIndex: number,
  outcome: 'victory' | 'defeat' | 'draw',
): {
  goldEarned: number;
  rankChange: RankChangeSummary;
  honorGained: number;
  commanderPromotedTo: number | null;
} {
  ensureSaveRankingState(save);
  const stats = getArmyPvpStats(save, armyIndex);
  const previousRank = stats.rank;
  const previousCount = stats.rankCount;
  const goldEarned = computeRankedMatchGoldReward(stats.rank, outcome);

  if (outcome === 'victory') {
    stats.wins += 1;
    stats.rankCount += 1;
  } else if (outcome === 'defeat') {
    stats.losses += 1;
    stats.rankCount -= 1;
  } else {
    stats.draws += 1;
  }

  let promoted = false;
  let demoted = false;
  if (stats.rankCount >= PVP_METER_MAX + 1) {
    if (stats.rank < PVP_RANK_MAX) {
      stats.rank += 1;
      stats.rankCount = 0;
      promoted = true;
    } else {
      stats.rankCount = PVP_METER_MAX;
    }
  } else if (stats.rankCount <= PVP_METER_MIN - 1) {
    if (stats.rank > PVP_RANK_MIN) {
      stats.rank -= 1;
      stats.rankCount = 0;
      demoted = true;
    } else {
      stats.rankCount = PVP_METER_MIN;
    }
  }

  const honorGained = outcome === 'victory' ? 18 + stats.rank * 3 : outcome === 'draw' ? 8 : 5;
  const { commanderPromotedTo } = grantCommanderHonor(save, honorGained);

  return {
    goldEarned,
    rankChange: {
      armyIndex: stats.armyIndex,
      previousRank,
      newRank: stats.rank,
      previousCount,
      newCount: stats.rankCount,
      promoted,
      demoted,
    },
    honorGained,
    commanderPromotedTo,
  };
}

export function grantCommanderHonor(
  save: CampaignSaveV2,
  honorAmount: number,
): { honorGained: number; commanderPromotedTo: number | null } {
  ensureSaveRankingState(save);
  const prevCmdRank = save.commanderRankId ?? 1;
  const gain = Math.max(0, Math.floor(honorAmount));
  save.honorPoints = (save.honorPoints ?? 0) + gain;
  const nextCmdRank = getCommanderRankForHonor(save.honorPoints).id;
  save.commanderRankId = Math.max(prevCmdRank, nextCmdRank);
  return {
    honorGained: gain,
    commanderPromotedTo: save.commanderRankId > prevCmdRank ? save.commanderRankId : null,
  };
}
