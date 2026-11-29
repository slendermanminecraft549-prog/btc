import type { TutorialId } from '../shared/types';

export type TutorialArrowDir = 'up' | 'down' | 'left' | 'right';

export interface TutorialArrowDef {
  x: number;
  y: number;
  dir: TutorialArrowDir;
}

export interface GuidedStepDef {
  scene: 'CampaignScene' | 'ArmyFormationScene' | 'UnitCreationScene' | 'BattleFieldScene';
  boxX: number;
  boxY: number;
  bodyKey: string;
  arrows: TutorialArrowDef[];
  waitForAction?: boolean;
}

export const GUIDED_TUTORIAL_STEPS: Partial<Record<TutorialId, GuidedStepDef[]>> = {
  TUTORIAL_INGAME: [
    { scene: 'BattleFieldScene', boxX: 400, boxY: 260, bodyKey: 'tuto.ingame.s1', arrows: [] },
    { scene: 'BattleFieldScene', boxX: 400, boxY: 220, bodyKey: 'tuto.ingame.s2', arrows: [{ x: 446, y: 66, dir: 'up' }] },
    { scene: 'BattleFieldScene', boxX: 400, boxY: 220, bodyKey: 'tuto.ingame.s3', arrows: [{ x: 392, y: 84, dir: 'up' }] },
    { scene: 'BattleFieldScene', boxX: 400, boxY: 220, bodyKey: 'tuto.ingame.s4', arrows: [{ x: 330, y: 66, dir: 'up' }], waitForAction: true },
  ],
  TUTORIAL_INITIAL: [
    { scene: 'CampaignScene', boxX: 400, boxY: 230, bodyKey: 'tuto.initial.s1', arrows: [{ x: 114, y: 64, dir: 'up' }], waitForAction: true },
    {
      scene: 'ArmyFormationScene',
      boxX: 590,
      boxY: 310,
      bodyKey: 'tuto.initial.s2',
      arrows: [{ x: 180, y: 198, dir: 'up' }, { x: 366, y: 350, dir: 'down' }],
    },
    {
      scene: 'ArmyFormationScene',
      boxX: 400,
      boxY: 270,
      bodyKey: 'tuto.initial.s3',
      arrows: [
        { x: 152, y: 505, dir: 'down' },
        { x: 259, y: 505, dir: 'down' },
        { x: 366, y: 505, dir: 'down' },
        { x: 473, y: 505, dir: 'down' },
        { x: 580, y: 505, dir: 'down' },
      ],
    },
    { scene: 'ArmyFormationScene', boxX: 400, boxY: 230, bodyKey: 'tuto.initial.s4', arrows: [{ x: 462, y: 64, dir: 'up' }], waitForAction: true },
  ],
  TUTORIAL_ARCHER: [
    { scene: 'CampaignScene', boxX: 400, boxY: 230, bodyKey: 'tuto.archer.s1', arrows: [{ x: 114, y: 64, dir: 'up' }], waitForAction: true },
    { scene: 'ArmyFormationScene', boxX: 400, boxY: 310, bodyKey: 'tuto.archer.s2', arrows: [] },
    {
      scene: 'ArmyFormationScene',
      boxX: 590,
      boxY: 310,
      bodyKey: 'tuto.archer.s3',
      arrows: [{ x: 250, y: 198, dir: 'up' }, { x: 152, y: 350, dir: 'down' }, { x: 259, y: 350, dir: 'down' }],
    },
    { scene: 'ArmyFormationScene', boxX: 400, boxY: 230, bodyKey: 'tuto.archer.s4', arrows: [{ x: 462, y: 64, dir: 'up' }], waitForAction: true },
  ],
  TUTORIAL_FLAG: [
    { scene: 'CampaignScene', boxX: 400, boxY: 230, bodyKey: 'tuto.flag.s1', arrows: [{ x: 114, y: 64, dir: 'up' }], waitForAction: true },
    { scene: 'ArmyFormationScene', boxX: 400, boxY: 310, bodyKey: 'tuto.flag.s2', arrows: [] },
    { scene: 'ArmyFormationScene', boxX: 400, boxY: 310, bodyKey: 'tuto.flag.s3', arrows: [] },
  ],
  TUTORIAL_WIZARD: [
    { scene: 'CampaignScene', boxX: 400, boxY: 230, bodyKey: 'tuto.wizard.s1', arrows: [{ x: 114, y: 64, dir: 'up' }], waitForAction: true },
    { scene: 'ArmyFormationScene', boxX: 400, boxY: 310, bodyKey: 'tuto.wizard.s2', arrows: [] },
  ],
  TUTORIAL_TIMER: [
    { scene: 'CampaignScene', boxX: 400, boxY: 230, bodyKey: 'tuto.timer.s1', arrows: [{ x: 114, y: 64, dir: 'up' }], waitForAction: true },
    { scene: 'ArmyFormationScene', boxX: 400, boxY: 310, bodyKey: 'tuto.timer.s2', arrows: [] },
  ],
  TUTORIAL_CREATE_UNIT: [
    { scene: 'CampaignScene', boxX: 400, boxY: 230, bodyKey: 'tuto.create.p1', arrows: [{ x: 114, y: 64, dir: 'up' }], waitForAction: true },
    { scene: 'ArmyFormationScene', boxX: 434, boxY: 260, bodyKey: 'tuto.create.p2', arrows: [{ x: 434, y: 120, dir: 'up' }], waitForAction: true },
    { scene: 'UnitCreationScene', boxX: 590, boxY: 450, bodyKey: 'tuto.create.p3', arrows: [{ x: 288, y: 148, dir: 'up' }, { x: 580, y: 150, dir: 'up' }] },
    { scene: 'UnitCreationScene', boxX: 590, boxY: 450, bodyKey: 'tuto.create.p4', arrows: [{ x: 288, y: 268, dir: 'up' }, { x: 580, y: 150, dir: 'up' }] },
    { scene: 'UnitCreationScene', boxX: 590, boxY: 340, bodyKey: 'tuto.create.p5', arrows: [{ x: 386, y: 343, dir: 'left' }] },
    { scene: 'UnitCreationScene', boxX: 590, boxY: 340, bodyKey: 'tuto.create.p6', arrows: [{ x: 264, y: 534, dir: 'up' }], waitForAction: true },
    { scene: 'ArmyFormationScene', boxX: 400, boxY: 330, bodyKey: 'tuto.create.p7', arrows: [{ x: 180, y: 198, dir: 'up' }] },
  ],
};

export function hasGuidedSteps(id: TutorialId): boolean {
  return Boolean(GUIDED_TUTORIAL_STEPS[id]?.length);
}
