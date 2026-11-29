import type { Language } from '../shared/settings';
import type {
  ActStageDef,
  BattlefieldTheme,
  CampaignEnemyArmy,
  ChapterId,
  ChapterMetaDef,
  EnemyUnitSpec,
  StageRewardItem,
} from '../shared/types';
import rawStagesJson from './campaignStages.json';
import rawTextsEnJson from './campaignTexts.en.json';
import rawTextsViJson from './campaignTexts.vi.json';

interface RawStageEntry {
  id: number;
  chapter: ChapterId;
  act: 1 | 2 | 3;
  chapterStage: number;
  code: string;
  campaignIcon: number;
  iconKey: string;
  theme: BattlefieldTheme;
  bgKey: string;
  goldReward: number;
  boosterPackSwfId: number | null;
  itemRewards: StageRewardItem[];
  isEndAct: boolean;
  endActFrame: number | null;
  enemies: EnemyUnitSpec[];
  enemyArmy: CampaignEnemyArmy;
}

interface RawStageText {
  name: string;
  storyPages: string[];
  endStory: string;
}

interface RawTextsBundle {
  chapters: Record<string, { name: string; acts: Record<string, string> }>;
  chapter1EndEpilogue: string;
  chapter1CompletedTitle: string;
  stages: Record<string, RawStageText>;
}

const textsBundles: Record<Language, RawTextsBundle> = {
  en: rawTextsEnJson as RawTextsBundle,
  vi: rawTextsViJson as RawTextsBundle,
};
const stagesRaw = (rawStagesJson as { stages: RawStageEntry[] }).stages;

export const CHAPTERS: readonly ChapterMetaDef[] = [
  { id: 1, nameKey: 'camp.chapter1Title', defaultName: 'Anh Hùng', acts: [1, 2, 3], totalStages: 29 },
  { id: 2, nameKey: 'camp.chapter2Title', defaultName: 'Tro Tàn Berhyte', acts: [1], totalStages: 9 },
  { id: 3, nameKey: 'camp.chapter3Title', defaultName: 'Kỷ Nguyên Thần Thoại', acts: [1], totalStages: 10 },
];

export const CHAPTER_MAX_STAGE: Record<ChapterId, number> = {
  1: 29,
  2: 9,
  3: 10,
};

export function getCampaignStageText(
  stageId: number,
  lang: Language = 'vi',
): { name: string; story: string; storyPages: string[]; endStory: string } {
  const bundle = textsBundles[lang] ?? textsBundles.vi;
  const txt = bundle.stages[String(stageId)] ?? textsBundles.en.stages[String(stageId)];
  if (!txt) {
    return { name: `Màn ${stageId}`, story: '', storyPages: [''], endStory: '' };
  }
  const pages = txt.storyPages.length > 0 ? txt.storyPages : [''];
  return {
    name: txt.name,
    story: pages[0] ?? '',
    storyPages: pages,
    endStory: txt.endStory,
  };
}

export const ALL_CAMPAIGN_STAGES: ActStageDef[] = stagesRaw.map((raw) => {
  const txt = getCampaignStageText(raw.id, 'vi');
  return {
    id: raw.id,
    chapter: raw.chapter,
    act: raw.act,
    chapterStage: raw.chapterStage,
    code: raw.code,
    name: txt.name,
    story: txt.story,
    storyPages: txt.storyPages,
    endStory: txt.endStory,
    theme: raw.theme,
    bgKey: raw.bgKey,
    campaignIcon: raw.campaignIcon,
    iconKey: raw.iconKey,
    goldReward: raw.goldReward,
    boosterRewardId: null,
    itemRewards: raw.itemRewards,
    isEndAct: raw.isEndAct,
    endActFrame: raw.endActFrame,
    enemies: raw.enemies,
    enemyArmy: raw.enemyArmy,
  };
});

export function getChapterMeta(chapter: ChapterId): ChapterMetaDef {
  return CHAPTERS.find((c) => c.id === chapter) ?? CHAPTERS[0];
}

export function getCampaignStage(id: number): ActStageDef {
  return ALL_CAMPAIGN_STAGES.find((s) => s.id === id) ?? ALL_CAMPAIGN_STAGES[0];
}

export function getStagesForChapter(chapter: ChapterId): ActStageDef[] {
  return ALL_CAMPAIGN_STAGES.filter((s) => s.chapter === chapter);
}

export function getStagesForChapterAct(chapter: ChapterId, act: 1 | 2 | 3): ActStageDef[] {
  return ALL_CAMPAIGN_STAGES.filter((s) => s.chapter === chapter && s.act === act);
}

export function getNextStageInChapter(stage: ActStageDef): ActStageDef | null {
  return (
    ALL_CAMPAIGN_STAGES.find(
      (s) => s.chapter === stage.chapter && s.chapterStage === stage.chapterStage + 1,
    ) ?? null
  );
}

export function getStageByChapterPos(chapter: ChapterId, chapterStage: number): ActStageDef | null {
  return (
    ALL_CAMPAIGN_STAGES.find((s) => s.chapter === chapter && s.chapterStage === chapterStage) ?? null
  );
}

export function getCampaignEpilogue(lang: Language = 'vi'): string {
  const bundle = textsBundles[lang] ?? textsBundles.vi;
  return bundle.chapter1EndEpilogue || textsBundles.en.chapter1EndEpilogue || '';
}
