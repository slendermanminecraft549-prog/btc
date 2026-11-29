import type {
  CampaignSaveV2,
  TournamentAwardSummary,
  TournamentSlotState,
  TournamentState,
} from '../../shared/types';
import { pickPvpOpponent } from './OpponentGenerator';
import { grantCommanderHonor } from './RankSystem';

export const TOURNAMENT_STAGE_COUNT = 5;

// Exact SWF TournamentPanel::CheckTournamentRank formula
export function computeTournamentBaseRank(silverSkulls: number, goldSkulls: number): number {
  const totalSkulls = Math.max(0, silverSkulls) + Math.max(0, goldSkulls);
  return Math.max(1, Math.min(20, Math.round(totalSkulls * 5 + 1)));
}

// Exact SWF EndGameScreen stage reward formula: min(500, 200 + floor(s / 5) * 50)
export function computeTournamentStageGold(silverSkulls: number, goldSkulls: number): number {
  const s = Math.round((Math.max(0, silverSkulls) + Math.max(0, goldSkulls)) * 5);
  return Math.min(500, 200 + Math.floor(s / 5) * 50);
}

// Exact SWF TournamentPanel::CheckPlayTournamentAnim & EndGameScreen Gold Skull check:
// Gold skull awarded whenever silver > 0 && floor(silver / 4) > gold && silver % 4 === 0
export function isNextCompletionGoldSkull(silverSkulls: number, goldSkulls: number): boolean {
  return silverSkulls > 0 && Math.floor(silverSkulls / 4) > goldSkulls && silverSkulls % 4 === 0;
}

export function createTournamentSlots(
  baseRank: number,
  currentStage: number,
  rng: () => number = Math.random,
): TournamentSlotState[] {
  return Array.from({ length: TOURNAMENT_STAGE_COUNT }, (_, idx) => {
    const stage = idx + 1;
    const targetRank = Math.max(1, Math.min(20, baseRank + idx));
    const opponent = pickPvpOpponent(targetRank, 1000, rng);
    opponent.source = 'tournament';
    opponent.id = `tour_s${stage}_r${targetRank}_${Math.floor(rng() * 9999)}`;
    return {
      stage,
      targetRank,
      defeated: stage < currentStage,
      opponent,
    };
  });
}

export function ensureTournamentState(
  save: CampaignSaveV2,
  rng: () => number = Math.random,
): TournamentState {
  if (!save.tournament || !Array.isArray(save.tournament.slots) || save.tournament.slots.length !== 5) {
    const silver = Math.max(0, save.tournament?.silverSkulls ?? 0);
    const gold = Math.max(0, save.tournament?.goldSkulls ?? 0);
    const stage = Math.max(1, Math.min(TOURNAMENT_STAGE_COUNT, save.tournament?.currentStage ?? 1));
    const baseRank = computeTournamentBaseRank(silver, gold);
    save.tournament = {
      currentStage: stage,
      silverSkulls: silver,
      goldSkulls: gold,
      pendingSkullAnim: save.tournament?.pendingSkullAnim ?? null,
      slots: createTournamentSlots(baseRank, stage, rng),
    };
  }
  return save.tournament;
}

export function refreshTournamentOpponents(
  save: CampaignSaveV2,
  rng: () => number = Math.random,
): TournamentState {
  const tour = ensureTournamentState(save, rng);
  const baseRank = computeTournamentBaseRank(tour.silverSkulls, tour.goldSkulls);
  tour.slots = createTournamentSlots(baseRank, tour.currentStage, rng);
  return tour;
}

export function applyTournamentOutcome(
  save: CampaignSaveV2,
  outcome: 'victory' | 'defeat' | 'draw',
  rng: () => number = Math.random,
): {
  goldEarned: number;
  honorGained: number;
  commanderPromotedTo: number | null;
  award: TournamentAwardSummary;
} {
  const tour = ensureTournamentState(save, rng);
  const stageBefore = Math.max(1, Math.min(TOURNAMENT_STAGE_COUNT, tour.currentStage));

  if (outcome !== 'victory') {
    const consolationGold = outcome === 'draw' ? 75 : 50;
    const { honorGained, commanderPromotedTo } = grantCommanderHonor(save, 6);
    return {
      goldEarned: consolationGold,
      honorGained,
      commanderPromotedTo,
      award: {
        clearedStage: stageBefore,
        completedTournament: false,
        awardedSkull: null,
        bonusGold: 0,
      },
    };
  }

  const slot = tour.slots[stageBefore - 1];
  if (slot) slot.defeated = true;

  const stageGold = computeTournamentStageGold(tour.silverSkulls, tour.goldSkulls);
  const nextStage = stageBefore + 1;
  let awardedSkull: 'silver' | 'gold' | null = null;
  let bonusGold = 0;
  let completedTournament = false;

  if (nextStage > TOURNAMENT_STAGE_COUNT) {
    completedTournament = true;
    const goldSkull = isNextCompletionGoldSkull(tour.silverSkulls, tour.goldSkulls);
    if (goldSkull) {
      awardedSkull = 'gold';
      bonusGold = 5000;
      tour.goldSkulls += 1;
      tour.pendingSkullAnim = 'gold';
    } else {
      awardedSkull = 'silver';
      bonusGold = 1000;
      tour.silverSkulls += 1;
      tour.pendingSkullAnim = 'silver';
    }
    tour.currentStage = 1;
    const nextBaseRank = computeTournamentBaseRank(tour.silverSkulls, tour.goldSkulls);
    tour.slots = createTournamentSlots(nextBaseRank, 1, rng);
  } else {
    tour.currentStage = nextStage;
  }

  const honorGain = 22 + stageBefore * 6 + (completedTournament ? 45 : 0);
  const { honorGained, commanderPromotedTo } = grantCommanderHonor(save, honorGain);
  return {
    goldEarned: stageGold + bonusGold,
    honorGained,
    commanderPromotedTo,
    award: {
      clearedStage: stageBefore,
      completedTournament,
      awardedSkull,
      bonusGold,
    },
  };
}
