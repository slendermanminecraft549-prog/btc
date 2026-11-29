import { describe, expect, it } from 'vitest';
import {
  COMMANDER_RANKS_24,
  getCommanderRankById,
  getPvpRankTier,
  PVP_RANK_TIERS,
} from '../src/data/ranking.data';
import {
  applyArenaBattleOutcome,
  ensureArenaState,
} from '../src/simulation/economy/ArenaManager';
import { CampaignManager } from '../src/simulation/economy/CampaignManager';
import {
  applyPvpMatchOutcome,
  computeRankedMatchGoldReward,
  getArmyPvpStats,
  grantCommanderHonor,
  resetArmyPvpStats,
} from '../src/simulation/economy/RankSystem';
import {
  applyTournamentOutcome,
  computeTournamentBaseRank,
  computeTournamentStageGold,
  ensureTournamentState,
  isNextCompletionGoldSkull,
} from '../src/simulation/economy/TournamentManager';

describe('SWF 1:1 Ranking System (20 PvP Tiers + 24 Commander Ranks) & Tournament Tower', () => {
  it('defines exact 20 PvP ladder ranks and 24 ModelRankingEnum commander ranks', () => {
    expect(PVP_RANK_TIERS.length).toBe(20);
    expect(getPvpRankTier(1).enName).toBe('WOOD CHALLENGER');
    expect(getPvpRankTier(19).enName).toBe('CHAMPION');
    expect(getPvpRankTier(20).enName).toBe('LEGEND');

    expect(COMMANDER_RANKS_24.length).toBe(24);
    expect(getCommanderRankById(1).enName).toBe('Serf');
    expect(getCommanderRankById(2).enName).toBe('Peasant');
    expect(getCommanderRankById(3).enName).toBe('Conscript');
    expect(getCommanderRankById(21).enName).toBe('Warlord');
    expect(getCommanderRankById(23).enName).toBe('Overlord');
    expect(getCommanderRankById(24).enName).toBe('Emperor');
  });

  it('implements exact SWF -10..+10 meter, +-11 rank transitions, clamping, and cash rewards', () => {
    const mgr = new CampaignManager();
    const save = mgr.getSave();
    ensureArenaState(save);

    // Draws award base cash (100 + rank*25) without changing rankCount
    expect(computeRankedMatchGoldReward(1, 'draw')).toBe(125);
    expect(computeRankedMatchGoldReward(1, 'victory')).toBe(250);
    expect(computeRankedMatchGoldReward(10, 'victory')).toBe(700);

    // Cannot demote below Rank 1 count -10
    for (let i = 0; i < 15; i += 1) applyPvpMatchOutcome(save, 0, 'defeat');
    let st = getArmyPvpStats(save, 0);
    expect(st.rank).toBe(1);
    expect(st.rankCount).toBe(-10);

    resetArmyPvpStats(save, 0);
    // 10 victories -> rankCount = +10 (still rank 1)
    for (let i = 0; i < 10; i += 1) {
      const r = applyPvpMatchOutcome(save, 0, 'victory');
      expect(r.rankChange.promoted).toBe(false);
    }
    expect(getArmyPvpStats(save, 0).rankCount).toBe(10);

    // 11th victory -> promotes to rank 2, resets rankCount = 0
    const promo = applyPvpMatchOutcome(save, 0, 'victory');
    expect(promo.rankChange.promoted).toBe(true);
    expect(promo.rankChange.previousRank).toBe(1);
    expect(promo.rankChange.newRank).toBe(2);
    expect(getArmyPvpStats(save, 0).rankCount).toBe(0);

    // Demote back from rank 2 -> 1 at -11
    for (let i = 0; i < 10; i += 1) applyPvpMatchOutcome(save, 0, 'defeat');
    const demo = applyPvpMatchOutcome(save, 0, 'defeat');
    expect(demo.rankChange.demoted).toBe(true);
    expect(demo.rankChange.newRank).toBe(1);
    expect(getArmyPvpStats(save, 0).rankCount).toBe(0);

    // Rank 20 clamps max rankCount at +10
    st = getArmyPvpStats(save, 0);
    st.rank = 20;
    st.rankCount = 10;
    const capRes = applyPvpMatchOutcome(save, 0, 'victory');
    expect(capRes.rankChange.promoted).toBe(false);
    expect(getArmyPvpStats(save, 0).rank).toBe(20);
    expect(getArmyPvpStats(save, 0).rankCount).toBe(10);

    // Honor advances 24-tier Commander rank up to Emperor (24)
    const honorRes = grantCommanderHonor(save, 5000);
    expect(honorRes.commanderPromotedTo).toBe(24);
    expect(save.commanderRankId).toBe(24);
  });

  it('implements SWF 5-slot tournament formulas, Silver Skulls (+1000) & Gold Skulls (+5000 every 4 silvers)', () => {
    const save = new CampaignManager().getSave();
    const tour = ensureTournamentState(save, () => 0.1);
    expect(tour.currentStage).toBe(1);
    expect(tour.slots.length).toBe(5);
    expect(computeTournamentBaseRank(0, 0)).toBe(1);
    expect(tour.slots.map((s) => s.targetRank)).toEqual([1, 2, 3, 4, 5]);
    expect(computeTournamentStageGold(0, 0)).toBe(200);

    // Complete 4 full tournaments -> 4 Silver Skulls
    for (let t = 0; t < 4; t += 1) {
      let lastRes: ReturnType<typeof applyTournamentOutcome> | null = null;
      for (let st = 1; st <= 5; st += 1) {
        lastRes = applyTournamentOutcome(save, 'victory', () => 0.2);
      }
      expect(lastRes?.award.completedTournament).toBe(true);
      expect(lastRes?.award.awardedSkull).toBe('silver');
      expect(lastRes?.award.bonusGold).toBe(1000);
    }
    expect(save.tournament?.silverSkulls).toBe(4);
    expect(save.tournament?.goldSkulls).toBe(0);
    expect(isNextCompletionGoldSkull(4, 0)).toBe(true);

    // 5th tournament clears at silver=4, gold=0 -> triggers Gold Skull (+5000 G bonus)
    let fifthFinal: ReturnType<typeof applyTournamentOutcome> | null = null;
    for (let st = 1; st <= 5; st += 1) {
      fifthFinal = applyTournamentOutcome(save, 'victory', () => 0.2);
    }
    expect(fifthFinal?.award.awardedSkull).toBe('gold');
    expect(fifthFinal?.award.bonusGold).toBe(5000);
    expect(save.tournament?.goldSkulls).toBe(1);
    expect(save.tournament?.silverSkulls).toBe(4);

    // Next cycle rank formula reflects total skulls (1 + 4 = 5 -> round(5*5+1) = 26 -> clamped 20)
    expect(computeTournamentBaseRank(4, 1)).toBe(20);

    // Verify ArenaManager end-to-end outcome persists gold + flag bonus checks
    const goldBefore = save.gold;
    const outcomeRes = applyArenaBattleOutcome(
      save,
      { kind: 'pvp500', returnPanel: 'classic500', playerArmyIndex: 4 },
      'victory',
    );
    expect(outcomeRes.goldEarned).toBe(250);
    expect(save.gold).toBe(goldBefore + 250);
  });
});
