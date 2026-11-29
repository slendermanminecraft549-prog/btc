import { t } from '../i18n';
import type {
  ActStageDef,
  BattlefieldTheme,
  SquadSpeed,
  UnitLoadout,
} from '../shared/types';
import { generateProceduralSurvivalArmy } from '../simulation/economy/ProceduralArmyGenerator';
import survivalWavesJson from './survivalWaves.json';

export type SurvivalModeKind = 'standard20' | 'endless';

export interface SurvivalPlacement {
  unitIdx: number;
  squadIndex: number;
  col: 0 | 1 | 2;
  row: number;
}

export interface SurvivalArmyUnit {
  name: string;
  loadout: UnitLoadout;
}

export interface SurvivalArmyTemplate {
  name: string;
  squadSpeeds: SquadSpeed[];
  units: SurvivalArmyUnit[];
  placements: SurvivalPlacement[];
}

export const SURVIVAL_MAX_STANDARD_WAVE = 20;

export const SURVIVAL_THEMES: readonly BattlefieldTheme[] = [
  'valley',
  'woods',
  'cavern',
  'village',
  'swamp',
  'crypt',
  'snow',
  'bridge',
  'desert',
  'wasteland',
  'meadow',
  'deadwoods',
  'highlands',
  'mountain',
  'night_peak',
  'frozen_ruins',
];

export const SURVIVAL_WAVES: readonly (readonly SurvivalArmyTemplate[])[] = (
  survivalWavesJson as { waves: SurvivalArmyTemplate[][] }
).waves;

export function getSurvivalWaveBonusDef(wave: number): number {
  if (wave <= SURVIVAL_MAX_STANDARD_WAVE) return 0;
  return (wave - SURVIVAL_MAX_STANDARD_WAVE) * 3;
}

export function pickSurvivalWaveArmy(
  wave: number,
  rng: () => number = Math.random,
): { army: SurvivalArmyTemplate; bonusDef: number } {
  const safeWave = Math.max(1, Math.floor(wave));
  const bonusDef = getSurvivalWaveBonusDef(safeWave);
  const procChance = safeWave > SURVIVAL_MAX_STANDARD_WAVE ? 0.8 : 0.45;
  if (rng() < procChance) {
    const proc = generateProceduralSurvivalArmy(safeWave, rng);
    if (proc.placements.length > 0) {
      return { army: proc, bonusDef };
    }
  }
  const poolIdx =
    safeWave <= SURVIVAL_MAX_STANDARD_WAVE
      ? safeWave - 1
      : 16 + ((safeWave - 21) % 4);
  const pool = SURVIVAL_WAVES[poolIdx] ?? SURVIVAL_WAVES[0];
  const pickIdx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  return {
    army: pool[pickIdx],
    bonusDef,
  };
}

export function buildSurvivalStageMeta(
  mode: SurvivalModeKind,
  theme: BattlefieldTheme,
  wave = 1,
): ActStageDef {
  return {
    id: 0,
    chapter: 1,
    act: 1,
    chapterStage: 0,
    code: t('battle.waveBanner', { wave }),
    name: mode === 'endless' ? t('surv.metaEndless') : t('surv.metaStandard'),
    story: t('surv.metaStory'),
    storyPages: [t('surv.metaStory')],
    endStory: '',
    theme,
    campaignIcon: 1,
    goldReward: 0,
    itemRewards: [],
    enemies: [],
    mapX: 0,
    mapY: 0,
  };
}
