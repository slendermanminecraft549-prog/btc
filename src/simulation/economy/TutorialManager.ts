import type { CampaignSaveV2, TutorialId } from '../../shared/types';
import { ensureChapterProgress } from './CampaignProgressHelper';

export interface TutorialMeta {
  id: TutorialId;
  pages: number;
  titleKey: string;
  bodyKeys: string[];
}

export const ALL_TUTORIAL_IDS: readonly TutorialId[] = [
  'TUTORIAL_INITIAL',
  'TUTORIAL_ARCHER',
  'TUTORIAL_FLAG',
  'TUTORIAL_WIZARD',
  'TUTORIAL_TIMER',
  'TUTORIAL_CREATE_UNIT',
  'TUTORIAL_BOOSTER',
  'TUTORIAL_BANNER',
  'TUTORIAL_INGAME',
  'TUTORIAL_UNLOCK_ACT2',
  'TUTORIAL_MULTIPLAYER',
];

export const TUTORIAL_META: Record<TutorialId, TutorialMeta> = {
  TUTORIAL_INITIAL: {
    id: 'TUTORIAL_INITIAL',
    pages: 4,
    titleKey: 'tuto.initial.title',
    bodyKeys: ['tuto.initial.s1', 'tuto.initial.s2', 'tuto.initial.s3', 'tuto.initial.s4'],
  },
  TUTORIAL_ARCHER: {
    id: 'TUTORIAL_ARCHER',
    pages: 4,
    titleKey: 'tuto.archer.title',
    bodyKeys: ['tuto.archer.s1', 'tuto.archer.s2', 'tuto.archer.s3', 'tuto.archer.s4'],
  },
  TUTORIAL_FLAG: {
    id: 'TUTORIAL_FLAG',
    pages: 3,
    titleKey: 'tuto.flag.title',
    bodyKeys: ['tuto.flag.s1', 'tuto.flag.s2', 'tuto.flag.s3'],
  },
  TUTORIAL_WIZARD: {
    id: 'TUTORIAL_WIZARD',
    pages: 2,
    titleKey: 'tuto.wizard.title',
    bodyKeys: ['tuto.wizard.s1', 'tuto.wizard.s2'],
  },
  TUTORIAL_TIMER: {
    id: 'TUTORIAL_TIMER',
    pages: 2,
    titleKey: 'tuto.timer.title',
    bodyKeys: ['tuto.timer.s1', 'tuto.timer.s2'],
  },
  TUTORIAL_CREATE_UNIT: {
    id: 'TUTORIAL_CREATE_UNIT',
    pages: 7,
    titleKey: 'tuto.create.title',
    bodyKeys: [
      'tuto.create.p1',
      'tuto.create.p2',
      'tuto.create.p3',
      'tuto.create.p4',
      'tuto.create.p5',
      'tuto.create.p6',
      'tuto.create.p7',
    ],
  },
  TUTORIAL_BOOSTER: {
    id: 'TUTORIAL_BOOSTER',
    pages: 1,
    titleKey: 'tuto.booster.title',
    bodyKeys: ['tuto.booster.body'],
  },
  TUTORIAL_BANNER: {
    id: 'TUTORIAL_BANNER',
    pages: 1,
    titleKey: 'tuto.banner.title',
    bodyKeys: ['tuto.banner.body'],
  },
  TUTORIAL_INGAME: {
    id: 'TUTORIAL_INGAME',
    pages: 4,
    titleKey: 'tuto.ingame.title',
    bodyKeys: ['tuto.ingame.s1', 'tuto.ingame.s2', 'tuto.ingame.s3', 'tuto.ingame.s4'],
  },
  TUTORIAL_UNLOCK_ACT2: {
    id: 'TUTORIAL_UNLOCK_ACT2',
    pages: 1,
    titleKey: 'tuto.act2.title',
    bodyKeys: ['tuto.act2.body'],
  },
  TUTORIAL_MULTIPLAYER: {
    id: 'TUTORIAL_MULTIPLAYER',
    pages: 6,
    titleKey: 'tuto.multiplayer.title',
    bodyKeys: [
      'tuto.multiplayer.p1',
      'tuto.multiplayer.p2',
      'tuto.multiplayer.p3',
      'tuto.multiplayer.p4',
      'tuto.multiplayer.p5',
      'tuto.multiplayer.p6',
    ],
  },
};

export function hasTutorialBeenShown(save: CampaignSaveV2, id: TutorialId): boolean {
  return Array.isArray(save.shownTutorials) && save.shownTutorials.includes(id);
}

export function markTutorialShown(save: CampaignSaveV2, id: TutorialId): void {
  if (!Array.isArray(save.shownTutorials)) save.shownTutorials = [];
  if (!save.shownTutorials.includes(id)) save.shownTutorials.push(id);
}

export function resetAllTutorials(save: CampaignSaveV2): void {
  save.shownTutorials = [];
  activeTutorial = null;
}

export interface ActiveTutorialState {
  id: TutorialId;
  step: number;
}

let activeTutorial: ActiveTutorialState | null = null;

export function getActiveTutorial(): ActiveTutorialState | null {
  return activeTutorial ? { ...activeTutorial } : null;
}

export function startActiveTutorial(id: TutorialId, step = 0): ActiveTutorialState {
  const maxStep = Math.max(0, (TUTORIAL_META[id]?.pages ?? 1) - 1);
  activeTutorial = { id, step: Math.min(Math.max(0, step), maxStep) };
  return { ...activeTutorial };
}

export function setActiveTutorialStep(step: number): ActiveTutorialState | null {
  if (!activeTutorial) return null;
  const maxStep = Math.max(0, (TUTORIAL_META[activeTutorial.id]?.pages ?? 1) - 1);
  activeTutorial = { id: activeTutorial.id, step: Math.min(Math.max(0, step), maxStep) };
  return { ...activeTutorial };
}

export function advanceActiveTutorial(): ActiveTutorialState | null {
  if (!activeTutorial) return null;
  const total = TUTORIAL_META[activeTutorial.id]?.pages ?? 1;
  if (activeTutorial.step + 1 >= total) {
    activeTutorial = null;
    return null;
  }
  activeTutorial = { id: activeTutorial.id, step: activeTutorial.step + 1 };
  return { ...activeTutorial };
}

export function clearActiveTutorial(): void {
  activeTutorial = null;
}

/** Campaign tutorial sequence (TUTORIAL_CREATE_UNIT unlocked right after stage 1-1). */
export function getNextCampaignTutorial(save: CampaignSaveV2): TutorialId | null {
  const prog = ensureChapterProgress(save);
  const lvl = prog[1] ?? 1;
  const checks: Array<[TutorialId, number]> = [
    ['TUTORIAL_INITIAL', 2],
    ['TUTORIAL_CREATE_UNIT', 2],
    ['TUTORIAL_ARCHER', 3],
    ['TUTORIAL_FLAG', 4],
    ['TUTORIAL_WIZARD', 5],
    ['TUTORIAL_TIMER', 6],
    ['TUTORIAL_UNLOCK_ACT2', 13],
  ];
  for (const [id, reqLvl] of checks) {
    if (lvl >= reqLvl && !hasTutorialBeenShown(save, id)) {
      return id;
    }
  }
  return null;
}
