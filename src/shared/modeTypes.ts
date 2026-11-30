import type { BoosterPackDef } from '../data/boosters.data';
import type { ArmyPreset, BattlefieldTheme, SquadUnitEntry, StageRewardItem } from './types';
import type { PlayerFlagConfig } from './flagTypes';

export type ArenaPanelId = 'menu' | 'classic500' | 'classic1000' | 'tournament' | 'coop_survival' | 'tower';
export type ArenaBattleKind = 'pvp500' | 'pvp1000' | 'tournament' | 'friend' | 'string' | 'coop_survival' | 'tower';
export type CoopRowPosition = 'front' | 'back';

export interface PvpRankTierDef {
  rank: number; // 1..20
  i18nKey: string;
  enName: string;
  viName: string;
  tierGroup: 'wood' | 'steel' | 'copper' | 'silver' | 'gold' | 'platinum' | 'champion' | 'legend';
  colorHex: string;
  emblemKey: string;
  emblemUrl: string;
}

export interface CommanderRankDef {
  id: number; // 1..24 (ModelRankingEnum)
  key: string;
  enName: string;
  viName: string;
  minHonor: number;
}

export interface ArmyPvpStats {
  armyIndex: number; // 0..3 (Classic 1000), 4 (Classic 500)
  activated: boolean;
  wins: number;
  losses: number;
  draws: number;
  rank: number; // 1..20
  rankCount: number; // -10..+10
}

export interface RankChangeSummary {
  armyIndex: number;
  previousRank: number;
  newRank: number;
  previousCount: number;
  newCount: number;
  promoted: boolean;
  demoted: boolean;
}

export interface OpponentArmySpec {
  id: string;
  name: string;
  ownerName: string;
  rank: number; // 1..20
  rankCount: number; // -10..+10
  pointCap: number;
  totalPoints: number;
  wins: number;
  losses: number;
  draws: number;
  flag: PlayerFlagConfig;
  preset: ArmyPreset;
  units: SquadUnitEntry[];
  source: 'sample' | 'procedural' | 'friend' | 'string' | 'tournament' | 'tower';
}

export interface TournamentSlotState {
  stage: number; // 1..5
  targetRank: number;
  defeated: boolean;
  opponent: OpponentArmySpec;
}

export interface TournamentState {
  currentStage: number; // 1..5 (next stage to fight; 6 when resetting)
  silverSkulls: number;
  goldSkulls: number;
  pendingSkullAnim?: 'silver' | 'gold' | null;
  slots: TournamentSlotState[];
}

export interface FriendEntry {
  id: string;
  name: string;
  commanderRankId: number; // 1..24
  rank500: number; // 1..20
  rank1000: number; // 1..20
  flag: PlayerFlagConfig;
  army1000String: string;
  army500String: string;
  isPresetNpc?: boolean;
}

export interface ArenaBattleConfig {
  kind: ArenaBattleKind;
  returnPanel: ArenaPanelId;
  playerArmyIndex: number;
  opponent?: OpponentArmySpec;
  tournamentStage?: number;
  towerFloor?: number;
  friendId?: string;
  coopFriendId?: string;
  coopRow?: CoopRowPosition;
  survivalMode?: 'standard20' | 'endless';
  theme?: BattlefieldTheme;
}

export interface TournamentAwardSummary {
  clearedStage: number;
  completedTournament: boolean;
  awardedSkull: 'silver' | 'gold' | null;
  bonusGold: number;
}

export interface TowerRewardSummary {
  clearedFloor: number;
  floorPoints: number;
  packValue: number;
  pack: BoosterPackDef;
  items: StageRewardItem[];
}

export interface ArenaBattleOutcomeResult {
  kind: ArenaBattleKind;
  outcome: 'victory' | 'defeat' | 'draw';
  goldEarned: number;
  rankChange: RankChangeSummary | null;
  honorGained: number;
  commanderPromotedTo: number | null;
  tournamentAward: TournamentAwardSummary | null;
  towerReward?: TowerRewardSummary | null;
  unlockedFlagIds: number[];
}

export interface DecodedArmyPayload {
  format: 'bc2' | 'swf_army' | 'swf_progress';
  armyName: string;
  ownerName?: string;
  pointCap: 500 | 1000;
  totalPoints: number;
  rank?: number;
  preset: ArmyPreset;
  units: SquadUnitEntry[];
  allArmies?: Array<{ slotIndex: number; preset: ArmyPreset; units: SquadUnitEntry[]; totalPoints: number }>;
}

export type TutorialId =
  | 'TUTORIAL_INITIAL'
  | 'TUTORIAL_CREATE_UNIT'
  | 'TUTORIAL_ARCHER'
  | 'TUTORIAL_WIZARD'
  | 'TUTORIAL_BOOSTER'
  | 'TUTORIAL_FLAG'
  | 'TUTORIAL_BANNER'
  | 'TUTORIAL_TIMER'
  | 'TUTORIAL_INGAME'
  | 'TUTORIAL_UNLOCK_ACT2'
  | 'TUTORIAL_MULTIPLAYER';

export interface DailyRewardState {
  lastClaimDate: string;
  streakDay: number;
}
