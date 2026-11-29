import { CHAPTER_MAX_STAGE, getCampaignStage } from '../../data/campaign.data';
import type { ActStageDef, CampaignSaveV2, ChapterId } from '../../shared/types';

export function ensureChapterProgress(save: CampaignSaveV2): Record<ChapterId, number> {
  if (!save.chapterUnlockedStage) {
    save.chapterUnlockedStage = {
      1: Math.max(1, Math.min(CHAPTER_MAX_STAGE[1], save.highestUnlockedStage || 1)),
      2: 1,
      3: 1,
    };
  } else {
    for (const ch of [1, 2, 3] as ChapterId[]) {
      const cur = save.chapterUnlockedStage[ch];
      save.chapterUnlockedStage[ch] =
        typeof cur === 'number' && cur >= 1
          ? Math.min(CHAPTER_MAX_STAGE[ch], Math.floor(cur))
          : 1;
    }
  }
  return save.chapterUnlockedStage;
}

export function isStageUnlocked(save: CampaignSaveV2, stage: ActStageDef): boolean {
  const prog = ensureChapterProgress(save);
  return stage.chapterStage <= prog[stage.chapter];
}

export function isActUnlocked(save: CampaignSaveV2, chapter: ChapterId, act: 1 | 2 | 3): boolean {
  if (act === 1) return true;
  const prog = ensureChapterProgress(save);
  if (chapter === 1) {
    if (act === 2) return prog[1] >= 10;
    if (act === 3) return prog[1] >= 20;
  }
  return false;
}

export function getChapterStageGlobalId(chapter: ChapterId, chapterStage: number): number {
  if (chapter === 1) return chapterStage;
  if (chapter === 2) return 29 + chapterStage;
  return 38 + chapterStage;
}

export function syncLegacyHighestStage(save: CampaignSaveV2): void {
  const prog = ensureChapterProgress(save);
  save.highestUnlockedStage = prog[1];
  // Also reflect if player cleared stages in ch2/3 beyond ch1
  const safeStage = getCampaignStage(save.highestUnlockedStage);
  if (safeStage.chapter !== 1) save.highestUnlockedStage = 1;
}
