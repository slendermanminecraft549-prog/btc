import { describe, expect, it } from 'vitest';
import {
  ALL_CAMPAIGN_STAGES,
  CHAPTERS,
  getCampaignStage,
  getStagesForChapter,
  getStagesForChapterAct,
} from '../src/data/campaign.data';
import { getEquipment } from '../src/data/itemsExtra.data';
import { RoundSimulation } from '../src/simulation/RoundSimulation';
import { CampaignManager } from '../src/simulation/economy/CampaignManager';
import { isActUnlocked, isStageUnlocked } from '../src/simulation/economy/CampaignProgressHelper';

describe('48-Stage 3-Chapter SWF Campaign, Story & EndAct Verification', () => {
  it('defines all 3 chapters and 48 authentic stages matching SWF ModelCampaignEnum', () => {
    expect(CHAPTERS.map((c) => c.id)).toEqual([1, 2, 3]);
    expect(ALL_CAMPAIGN_STAGES.length).toBe(48);

    expect(getStagesForChapter(1).length).toBe(29);
    expect(getStagesForChapterAct(1, 1).length).toBe(9);
    expect(getStagesForChapterAct(1, 2).length).toBe(10);
    expect(getStagesForChapterAct(1, 3).length).toBe(10);

    expect(getStagesForChapter(2).length).toBe(9);
    expect(getStagesForChapter(3).length).toBe(10);

    const endActStages = ALL_CAMPAIGN_STAGES.filter((s) => s.isEndAct);
    expect(endActStages.map((s) => s.id)).toEqual([9, 19, 29, 38, 48]);
    expect(endActStages.map((s) => s.endActFrame)).toEqual([1, 2, 3, 4, 5]);
  });

  it('has valid storyPages, endStory, catalog rewards, and runnable RoundSimulation for all 48 stages', () => {
    const mgr = new CampaignManager();
    const save = mgr.getSave();

    for (const stage of ALL_CAMPAIGN_STAGES) {
      expect(stage.name.trim().length).toBeGreaterThan(0);
      expect(stage.storyPages.length).toBeGreaterThanOrEqual(1);
      expect(stage.storyPages[0].trim().length).toBeGreaterThan(0);
      expect(stage.endStory.trim().length).toBeGreaterThan(0);
      expect(stage.campaignIcon).toBeGreaterThanOrEqual(1);
      expect(stage.campaignIcon).toBeLessThanOrEqual(48);

      for (const rw of stage.itemRewards) {
        expect(getEquipment(rw.itemId)).toBeDefined();
      }

      expect(stage.enemyArmy).toBeDefined();
      expect(stage.enemyArmy!.placements.length).toBeGreaterThan(0);
      for (const unit of stage.enemyArmy!.units) {
        expect(getEquipment(unit.loadout.creatureId)).toBeDefined();
      }

      const sim = new RoundSimulation(save, stage);
      sim.startBattle();
      for (let i = 0; i < 5; i += 1) sim.step(1 / 30);
      expect(sim.getSnapshot().enemyTotal).toBeGreaterThan(0);
    }
  });

  it('tracks independent unlock progress per chapter and flags EndAct victories', () => {
    const mgr = new CampaignManager();
    const initSave = mgr.getSave();

    // Stage 1 of each chapter is unlocked initially; Act 2 & 3 of Ch1 are locked
    expect(isStageUnlocked(initSave, getCampaignStage(1))).toBe(true);
    expect(isStageUnlocked(initSave, getCampaignStage(30))).toBe(true);
    expect(isStageUnlocked(initSave, getCampaignStage(39))).toBe(true);
    expect(isActUnlocked(initSave, 1, 2)).toBe(false);
    expect(isActUnlocked(initSave, 1, 3)).toBe(false);

    // Beat Ch2 stage 2-1 -> unlocks 2-2 without affecting Ch1
    const g2 = mgr.applyStageVictory(getCampaignStage(30));
    expect(g2.unlockedStage).toBe(31);
    expect(g2.isEndAct).toBe(false);
    expect(mgr.getSave().chapterUnlockedStage?.[1]).toBe(1);
    expect(mgr.getSave().chapterUnlockedStage?.[2]).toBe(2);

    // Beat Ch1 EndAct 1 (stage 1-9) -> flags EndAct frame 1 and unlocks Act 2 (1-10)
    const gEnd1 = mgr.applyStageVictory(getCampaignStage(9));
    expect(gEnd1.isEndAct).toBe(true);
    expect(gEnd1.endActFrame).toBe(1);
    expect(isActUnlocked(mgr.getSave(), 1, 2)).toBe(true);
    expect(isActUnlocked(mgr.getSave(), 1, 3)).toBe(false);

    // Beat Ch1 EndAct 2 (stage 1-19) -> flags EndAct frame 2 and unlocks Act 3 (1-20)
    const gEnd2 = mgr.applyStageVictory(getCampaignStage(19));
    expect(gEnd2.isEndAct).toBe(true);
    expect(gEnd2.endActFrame).toBe(2);
    expect(isActUnlocked(mgr.getSave(), 1, 3)).toBe(true);
  });
});
