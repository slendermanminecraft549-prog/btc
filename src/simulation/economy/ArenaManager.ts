import type {
  ArenaBattleConfig,
  ArenaBattleOutcomeResult,
  CampaignSaveV2,
} from '../../shared/types';
import { FLAG_PARTS } from '../../data/flags.data';
import { isFlagPartUnlocked, syncUnlockedFlags } from './FlagManager';
import { computeFriendBattleGold, ensureFriendsState } from './FriendManager';
import {
  applyPvpMatchOutcome,
  ensureSaveRankingState,
  grantCommanderHonor,
} from './RankSystem';
import {
  applyTournamentOutcome,
  ensureTournamentState,
} from './TournamentManager';
import {
  applyTowerBattleOutcome,
  ensureTowerState,
} from './TowerManager';

export function ensureArenaState(save: CampaignSaveV2): CampaignSaveV2 {
  ensureSaveRankingState(save);
  ensureTournamentState(save);
  ensureFriendsState(save);
  ensureTowerState(save);
  return save;
}

export function syncArenaFlagUnlocks(save: CampaignSaveV2): number[] {
  const newlyUnlocked = syncUnlockedFlags(save);
  const unlockedSet = new Set(save.unlockedFlagIds ?? []);

  // Arena alternate heraldry unlocks (Rank milestones + Tournament Gold Skulls + Co-op survival)
  const tour = ensureTournamentState(save);
  const maxPvpRank = Math.max(1, ...(save.armyPvpStats ?? []).map((s) => s.rank));
  const arenaBonusBudget =
    tour.goldSkulls * 3 +
    Math.floor(tour.silverSkulls / 2) +
    Math.floor((maxPvpRank - 1) / 3);

  if (arenaBonusBudget > 0) {
    const campaignParts = FLAG_PARTS.filter((p) => p.unlockKind === 'campaign');
    let granted = 0;
    for (const part of campaignParts) {
      if (granted >= arenaBonusBudget) break;
      if (!isFlagPartUnlocked(save, part.id)) {
        unlockedSet.add(part.id);
        newlyUnlocked.push(part.id);
        granted += 1;
      }
    }
  }

  save.unlockedFlagIds = Array.from(unlockedSet).sort((a, b) => a - b);
  return newlyUnlocked;
}

export function applyArenaBattleOutcome(
  save: CampaignSaveV2,
  config: ArenaBattleConfig,
  outcome: 'victory' | 'defeat' | 'draw',
  extra?: { survivalWave?: number },
  rng: () => number = Math.random,
): ArenaBattleOutcomeResult {
  ensureArenaState(save);

  if (config.kind === 'pvp500' || config.kind === 'pvp1000') {
    const res = applyPvpMatchOutcome(save, config.playerArmyIndex, outcome);
    save.gold += res.goldEarned;
    const unlockedFlagIds = syncArenaFlagUnlocks(save);
    return {
      kind: config.kind,
      outcome,
      goldEarned: res.goldEarned,
      rankChange: res.rankChange,
      honorGained: res.honorGained,
      commanderPromotedTo: res.commanderPromotedTo,
      tournamentAward: null,
      unlockedFlagIds,
    };
  }

  if (config.kind === 'tournament') {
    const res = applyTournamentOutcome(save, outcome, rng);
    save.gold += res.goldEarned;
    const unlockedFlagIds = syncArenaFlagUnlocks(save);
    return {
      kind: 'tournament',
      outcome,
      goldEarned: res.goldEarned,
      rankChange: null,
      honorGained: res.honorGained,
      commanderPromotedTo: res.commanderPromotedTo,
      tournamentAward: res.award,
      unlockedFlagIds,
    };
  }

  if (config.kind === 'coop_survival') {
    const wave = Math.max(1, Math.floor(extra?.survivalWave ?? 1));
    const goldEarned = wave <= 1 ? 0 : wave * 100;
    save.gold += goldEarned;
    save.bestCoopSurvivalWave = Math.max(save.bestCoopSurvivalWave ?? 0, wave);
    save.bestSurvivalWave = Math.max(save.bestSurvivalWave ?? 0, wave);
    const honorRes = grantCommanderHonor(save, wave * 4 + (outcome === 'victory' ? 40 : 0));
    const unlockedFlagIds = syncArenaFlagUnlocks(save);
    return {
      kind: 'coop_survival',
      outcome,
      goldEarned,
      rankChange: null,
      honorGained: honorRes.honorGained,
      commanderPromotedTo: honorRes.commanderPromotedTo,
      tournamentAward: null,
      unlockedFlagIds,
    };
  }

  if (config.kind === 'tower') {
    const floor = Math.max(1, Math.floor(config.towerFloor ?? 1));
    const floorPoints = Math.max(1, Math.round(config.opponent?.totalPoints || config.opponent?.pointCap || 100));
    const res = applyTowerBattleOutcome(save, floor, floorPoints, outcome, rng);
    const unlockedFlagIds = syncArenaFlagUnlocks(save);
    return {
      kind: 'tower',
      outcome,
      goldEarned: res.goldEarned,
      rankChange: null,
      honorGained: res.honorGained,
      commanderPromotedTo: res.commanderPromotedTo,
      tournamentAward: null,
      towerReward: res.towerReward,
      unlockedFlagIds,
    };
  }

  // Friend battle & Fight a String battle rewards (SWF EndGameScreen: 200 victory / 100 defeat or draw)
  const goldEarned = computeFriendBattleGold(outcome);
  save.gold += goldEarned;
  const honorRes = grantCommanderHonor(save, outcome === 'victory' ? 14 : 6);
  const unlockedFlagIds = syncArenaFlagUnlocks(save);
  return {
    kind: config.kind,
    outcome,
    goldEarned,
    rankChange: null,
    honorGained: honorRes.honorGained,
    commanderPromotedTo: honorRes.commanderPromotedTo,
    tournamentAward: null,
    unlockedFlagIds,
  };
}
