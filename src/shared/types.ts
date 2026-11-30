import type {
  ActStageDef,
  BattlefieldTheme,
  CampaignEnemyArmy,
  CampaignEnemyPlacement,
  CampaignEnemyUnit,
  ChapterId,
  ChapterMetaDef,
  EnemyUnitSpec,
  StageRewardItem,
} from './campaignTypes';

import type { CraftTier, FlagLayer, FlagPartDef, FlagUnlockKind, PlayerFlagConfig } from './flagTypes';
import type { ArmyPvpStats, DailyRewardState, FriendEntry, TournamentState, TutorialId } from './modeTypes';
export * from './modeTypes';

export type {
  ActStageDef, BattlefieldTheme, CampaignEnemyArmy, CampaignEnemyPlacement, CampaignEnemyUnit,
  ChapterId, ChapterMetaDef, CraftTier, EnemyUnitSpec, FlagLayer, FlagPartDef,
  FlagUnlockKind, PlayerFlagConfig, StageRewardItem,
};

export type Team = 'player' | 'enemy';

export type DamageType =
  | 'slash' | 'blunt' | 'pierce' | 'explosion' | 'fire'
  | 'ice' | 'poison' | 'thunder' | 'dark' | 'holy';

export const ALL_DAMAGE_TYPES: readonly DamageType[] = [
  'slash', 'blunt', 'pierce', 'explosion', 'fire', 'ice', 'poison', 'thunder', 'dark', 'holy',
];

export type DamageMap = Partial<Record<DamageType, number>>;
export type EquipSlot = 'creature' | 'weapon' | 'shield' | 'armor' | 'special';
export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export type ItemSetType = 'prime' | 'expansion1' | 'mythic';
export type WeaponKind =
  | 'one_hand' | 'two_hand' | 'spear' | 'bow' | 'pistol' | 'musket' | 'staff' | 'flag' | 'artillery';
export type SquadSpeed = 'HOLD' | 'SLOW' | 'FAST';

export type CreatureRace =
  | 'human' | 'orc' | 'imp' | 'undead' | 'insectoid' | 'vermin' | 'reptilian' | 'lycanthrope'
  | 'construct' | 'fishman' | 'octopod' | 'demon' | 'angel' | 'elemental' | 'immortal' | 'horsemen' | 'all';

export type ArtilleryVisual =
  | 'ballista' | 'catapult' | 'cannon' | 'undead_catapult' | 'steam_chariot'
  | 'plague_cannon' | 'giant_flamer' | 'steam_behemoth' | 'auto_catapult' | 'rusty_cannon';

export type SpellKind =
  | 'single' | 'frontline' | 'first_3_lines' | 'full_line' | 'melee' | 'all_enemies' | 'all_units'
  | 'all_non_undead_dmg' | 'heal_squad_def' | 'heal_squad_single' | 'heal_all_non_undead_single'
  | 'buff_squad_atk_single' | 'raise_undead_single' | 'morph_demon' | 'morph_squad_demon';

export interface SpellSpec {
  kind: SpellKind;
  damageType?: DamageType;
  attacks?: DamageMap;
  power: number;
  secondaryPower?: number;
  label: string;
}

export interface AuraSpec {
  target: 'self' | 'squad' | 'army' | 'enemy_army' | 'all';
  raceFilter?: CreatureRace;
  defBonus?: number;
  atkType?: DamageType;
  atkBonus?: number;
  attacks?: DamageMap;
  resists?: DamageMap;
  castTimeModSec?: number;
  reloadTimeModSec?: number;
  extraRaiseUndead?: boolean;
  label: string;
}

export interface OnAttackTriggerSpec {
  everyNthAttack: number;
  damageType: DamageType;
  power: number;
  behindCases: number;
  meleeAoE?: boolean;
  label: string;
}

export type OnStartKind =
  | 'tuloran_plate' | 'ancient_blade' | 'ancient_armor' | 'rampager_armor'
  | 'yasur_mythic' | 'aodan_mythic' | 'insectoid_queen_armor';

export interface TimedEffectSpec {
  everySec: number;
  kind:
    | 'larva_morph' | 'self_destruct' | 'recover_self_def' | 'gain_self_def'
    | 'army_lose_def' | 'vermin_lose_def' | 'army_poison_dmg' | 'army_gain_def'
    | 'all_fire_dmg' | 'zamaroth_sword';
  amount?: number;
}

export interface OnKillSpec {
  selfDefGain?: number;
  selfDefRecover?: number;
  squadDefGain?: number;
  squadDefRecover?: number;
  selfAtkGain?: { type: DamageType; amount: number };
  raiseUndead?: boolean;
}

export interface OnDeathSpec {
  explodeRadius?: number;
  explodeDamageType?: DamageType;
  explodePower?: number;
  raiseDelaySec?: number;
  raiseCount?: number;
  raiseKind?: 'undead' | 'demon_warrior' | 'immortal_warrior';
  buffRace?: CreatureRace;
  buffDef?: number;
  buffAtk?: { type: DamageType; amount: number };
  instantLoseBattle?: boolean;
}

export interface EquipmentDef {
  id: string;
  swfId?: number;
  visualFrame?: number;
  setType?: ItemSetType;
  name: string;
  slot: EquipSlot;
  rarity: ItemRarity;
  pointValue: number;
  goldCost?: number;
  weaponKind?: WeaponKind;
  race?: CreatureRace;
  alsoHuman?: boolean;
  isMythic?: boolean;
  defBonus: number;
  attacks?: DamageMap;
  resists?: DamageMap;
  rangeCases?: number;
  reloadTimeSec?: number;
  castingTimeSec?: number;
  castTimeReductionSec?: number;
  locksShield?: boolean;
  locksAllOthers?: boolean;
  caseWidth?: number;
  caseHeight?: number;
  splashCols?: number;
  splashRows?: number;
  meleeSplash?: boolean;
  pierceBehindCases?: number;
  selfDestructOnFire?: boolean;
  selfRecoilDmg?: number;
  onKillDefBonus?: number;
  onKillSquadDefBonus?: number;
  onAttackTrigger?: OnAttackTriggerSpec;
  onStart?: OnStartKind;
  timedEffects?: TimedEffectSpec[];
  onKillEffect?: OnKillSpec;
  onDeathEffect?: OnDeathSpec;
  timedSelfDestructSec?: number;
  regenDefPer10Sec?: number;
  artilleryVisual?: ArtilleryVisual;
  spell?: SpellSpec;
  aura?: AuraSpec;
  auras?: AuraSpec[];
  mountVisual?: 'horse' | 'boar';
  color: number;
  accent?: number;
  description: string;
}

export interface UnitLoadout {
  creatureId: string;
  weaponId: string | null;
  shieldId: string | null;
  armorId: string | null;
  specialId: string | null;
}

export interface ComputedUnitStats {
  pointValue: number;
  maxDef: number;
  attacks: Record<DamageType, number>;
  resists: Record<DamageType, number>;
  rangeCases: number;
  reloadTimeSec: number;
  castingTimeSec: number;
  unclampedChargeSec?: number;
  caseWidth: number;
  caseHeight: number;
  splashCols: number;
  splashRows: number;
  meleeSplash: boolean;
  pierceBehindCases: number;
  selfDestructOnFire: boolean;
  selfRecoilDmg: number;
  race: CreatureRace;
  alsoHuman: boolean;
  isMythic: boolean;
  onKillDefBonus: number;
  onKillSquadDefBonus: number;
  onAttackTrigger: OnAttackTriggerSpec | null;
  onStarts: OnStartKind[];
  timedEffects: TimedEffectSpec[];
  onKillEffects: OnKillSpec[];
  onDeathEffects: OnDeathSpec[];
  timedSelfDestructSec: number;
  regenDefPer10Sec: number;
  weaponKind: WeaponKind | null;
  isRanged: boolean;
  isCaster: boolean;
  isArtillery: boolean;
  artilleryVisual: ArtilleryVisual | null;
  spell: SpellSpec | null;
  auras: AuraSpec[];
  mountVisual: 'horse' | 'boar' | null;
}

export interface PlacedSquadUnit { unitId: string; col: 0 | 1 | 2; row: number; }
export interface ArmyPreset { name: string; squadSpeeds: SquadSpeed[]; squads: PlacedSquadUnit[][]; units?: SquadUnitEntry[]; }
export interface SquadUnitEntry {
  id: string; name: string; loadout: UnitLoadout; quantity: number;
  squadIndex: number | null; colPreference?: 0 | 1 | 2; rowPreference: number;
}
export interface CampaignSaveV2 {
  version: 2; gold: number; highestUnlockedStage: number; completedStages: number[];
  chapterUnlockedStage?: Record<ChapterId, number>;
  inventory: Record<string, number>; squadSpeeds: SquadSpeed[]; units: SquadUnitEntry[];
  activeArmyIndex?: number; armies?: ArmyPreset[]; bestSurvivalWave?: number;
  craftPoints?: number; flag?: PlayerFlagConfig; unlockedFlagIds?: number[];
  playerName?: string;
  commanderRankId?: number;
  honorPoints?: number;
  armyPvpStats?: ArmyPvpStats[];
  tournament?: TournamentState;
  friends?: FriendEntry[];
  bestCoopSurvivalWave?: number;
  towerHighestFloor?: number;
  shownTutorials?: TutorialId[];
  dailyReward?: DailyRewardState;
  cheatUnlimitedGold?: boolean;
}
export type {
  GridActorSnapshot,
  GridProjectileSnapshot,
  ProjectileVisual,
  RoundSnapshot,
} from './snapshotTypes';
