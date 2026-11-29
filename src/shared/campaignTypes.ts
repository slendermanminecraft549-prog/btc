import type { SquadSpeed, UnitLoadout } from './types';

export type ChapterId = 1 | 2 | 3;

export interface EnemyUnitSpec {
  name: string;
  loadout: UnitLoadout;
  quantity: number;
  squadIndex: number;
  speed: SquadSpeed;
}

export interface CampaignEnemyUnit {
  name: string;
  loadout: UnitLoadout;
}

export interface CampaignEnemyPlacement {
  unitIdx: number;
  squadIndex: number;
  col: 0 | 1 | 2;
  row: number;
}

export interface CampaignEnemyArmy {
  name: string;
  squadSpeeds: SquadSpeed[];
  units: CampaignEnemyUnit[];
  placements: CampaignEnemyPlacement[];
}

export interface StageRewardItem {
  itemId: string;
  qty: number;
}

export type BattlefieldTheme =
  | 'valley' | 'woods' | 'cavern' | 'village' | 'swamp'
  | 'crypt' | 'snow' | 'bridge' | 'desert' | 'wasteland'
  | 'meadow' | 'deadwoods' | 'highlands' | 'mountain' | 'night_peak' | 'frozen_ruins';

export interface ActStageDef {
  id: number;
  chapter: ChapterId;
  act: 1 | 2 | 3;
  chapterStage: number;
  code: string;
  name: string;
  story: string;
  storyPages: string[];
  endStory: string;
  theme: BattlefieldTheme;
  bgKey?: string;
  campaignIcon: number;
  iconKey?: string;
  goldReward: number;
  boosterRewardId?: string | null;
  itemRewards: StageRewardItem[];
  isEndAct?: boolean;
  endActFrame?: number | null;
  enemies: EnemyUnitSpec[];
  enemyArmy?: CampaignEnemyArmy;
  mapX?: number;
  mapY?: number;
}

export interface ChapterMetaDef {
  id: ChapterId;
  nameKey: string;
  defaultName: string;
  acts: Array<1 | 2 | 3>;
  totalStages: number;
}
