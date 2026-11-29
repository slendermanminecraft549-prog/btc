import { describe, expect, it } from 'vitest';
import { getAct1Stage } from '../src/data/act1.data';
import { ALL_EQUIPMENT } from '../src/data/itemsExtra.data';
import { CampaignManager, createInitialSaveV2 } from '../src/simulation/economy/CampaignManager';
import {
  canClaimDailyReward,
  claimDailyReward,
  DEFEAT_CONSOLATION_GOLD,
  GRINDING_GOLD_REWARD,
} from '../src/simulation/economy/DailyRewardManager';
import { filterEquipment } from '../src/simulation/economy/ItemFilterHelper';
import {
  advanceActiveTutorial,
  ALL_TUTORIAL_IDS,
  clearActiveTutorial,
  getActiveTutorial,
  getNextCampaignTutorial,
  hasTutorialBeenShown,
  markTutorialShown,
  resetAllTutorials,
  startActiveTutorial,
  TUTORIAL_META,
} from '../src/simulation/economy/TutorialManager';

describe('Feature 7: Tutorials, Daily & Grinding Rewards, and Rarity Filters', () => {
  it('defines all 11 ModelTutorialEnum entries and triggers campaign tutorials in SWF order', () => {
    expect(ALL_TUTORIAL_IDS).toHaveLength(11);
    expect(TUTORIAL_META.TUTORIAL_CREATE_UNIT.pages).toBe(7);
    expect(TUTORIAL_META.TUTORIAL_INITIAL.pages).toBe(4);
    expect(TUTORIAL_META.TUTORIAL_INGAME.pages).toBe(4);

    startActiveTutorial('TUTORIAL_INITIAL');
    expect(getActiveTutorial()).toEqual({ id: 'TUTORIAL_INITIAL', step: 0 });
    expect(advanceActiveTutorial()).toEqual({ id: 'TUTORIAL_INITIAL', step: 1 });
    expect(advanceActiveTutorial()).toEqual({ id: 'TUTORIAL_INITIAL', step: 2 });
    expect(advanceActiveTutorial()).toEqual({ id: 'TUTORIAL_INITIAL', step: 3 });
    expect(advanceActiveTutorial()).toBeNull();
    clearActiveTutorial();

    const save = createInitialSaveV2();
    expect(getNextCampaignTutorial(save)).toBeNull();

    save.chapterUnlockedStage = { 1: 2, 2: 1, 3: 1 };
    expect(getNextCampaignTutorial(save)).toBe('TUTORIAL_INITIAL');
    markTutorialShown(save, 'TUTORIAL_INITIAL');
    expect(hasTutorialBeenShown(save, 'TUTORIAL_INITIAL')).toBe(true);
    expect(getNextCampaignTutorial(save)).toBe('TUTORIAL_CREATE_UNIT');
    markTutorialShown(save, 'TUTORIAL_CREATE_UNIT');
    expect(getNextCampaignTutorial(save)).toBeNull();

    save.chapterUnlockedStage[1] = 7;
    expect(getNextCampaignTutorial(save)).toBe('TUTORIAL_ARCHER');
    markTutorialShown(save, 'TUTORIAL_ARCHER');
    markTutorialShown(save, 'TUTORIAL_FLAG');
    markTutorialShown(save, 'TUTORIAL_WIZARD');
    markTutorialShown(save, 'TUTORIAL_TIMER');
    expect(getNextCampaignTutorial(save)).toBeNull();

    resetAllTutorials(save);
    expect(hasTutorialBeenShown(save, 'TUTORIAL_INITIAL')).toBe(false);
    expect(getNextCampaignTutorial(save)).toBe('TUTORIAL_INITIAL');
  });

  it('cycles 5-day DailyRewardScreen rewards (250 -> 500 -> 1000 -> 2000 -> PRIME_DAILY_REWARD)', () => {
    const save = createInitialSaveV2();
    const startGold = save.gold;
    const expectedGold = [250, 500, 1000, 2000];

    for (let i = 0; i < 4; i++) {
      const date = `2026-11-0${i + 1}`;
      expect(canClaimDailyReward(save, date)).toBe(true);
      const res = claimDailyReward(save, date, () => 0.5);
      expect(res.claimed).toBe(true);
      expect(res.day).toBe(i + 1);
      expect(res.goldEarned).toBe(expectedGold[i]);
      expect(canClaimDailyReward(save, date)).toBe(false);
      expect(claimDailyReward(save, date).claimed).toBe(false);
    }

    expect(save.gold).toBe(startGold + 250 + 500 + 1000 + 2000);

    const day5 = claimDailyReward(save, '2026-11-05', () => 0.25);
    expect(day5.claimed).toBe(true);
    expect(day5.day).toBe(5);
    expect(day5.pack?.id).toBe('prime_daily_reward');
    expect(day5.itemsGranted).toHaveLength(1);
    expect((save.inventory[day5.itemsGranted[0].itemId] ?? 0) >= 1).toBe(true);

    const day6 = claimDailyReward(save, '2026-11-06');
    expect(day6.day).toBe(1);
    expect(day6.goldEarned).toBe(250);
  });

  it('grants 200G grinding reward on stage replay and 100G consolation gold on defeat', () => {
    const mgr = new CampaignManager();
    const stage1 = getAct1Stage(1);
    const first = mgr.applyStageVictory(stage1);
    expect(first.firstClear).toBe(true);
    expect(first.isGrinding).toBe(false);
    expect(first.goldEarned).toBe(stage1.goldReward);

    const replay = mgr.applyStageVictory(stage1);
    expect(replay.firstClear).toBe(false);
    expect(replay.isGrinding).toBe(true);
    expect(replay.goldEarned).toBe(GRINDING_GOLD_REWARD);

    const goldBeforeDefeat = mgr.getSave().gold;
    const consolation = mgr.applyStageDefeat(false);
    expect(consolation).toBe(DEFEAT_CONSOLATION_GOLD);
    expect(mgr.getSave().gold).toBe(goldBeforeDefeat + DEFEAT_CONSOLATION_GOLD);
    expect(mgr.applyStageDefeat(true)).toBe(0);
  });

  it('filters 344 items by rarity (common/uncommon/rare/legendary), slot, set, and search query', () => {
    const commons = filterEquipment(ALL_EQUIPMENT, { rarity: 'common' });
    const uncommons = filterEquipment(ALL_EQUIPMENT, { rarity: 'uncommon' });
    const rares = filterEquipment(ALL_EQUIPMENT, { rarity: 'rare' });
    const legendaries = filterEquipment(ALL_EQUIPMENT, { rarity: 'legendary' });

    expect(commons.length).toBeGreaterThan(0);
    expect(uncommons.length).toBeGreaterThan(0);
    expect(rares.length).toBeGreaterThan(0);
    expect(legendaries.length).toBeGreaterThan(0);
    expect(commons.length + uncommons.length + rares.length + legendaries.length).toBe(ALL_EQUIPMENT.length);

    const swordMatches = filterEquipment(ALL_EQUIPMENT, { slot: 'weapon', searchQuery: 'dagger' });
    expect(swordMatches.some((it) => it.id === 'wpn_dagger')).toBe(true);
  });
});
