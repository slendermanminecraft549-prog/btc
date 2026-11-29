import type { Team, UnitLoadout } from './types';

export type ProjectileVisual =
  | 'arrow'
  | 'balista'
  | 'cannon'
  | 'catapult'
  | 'fire'
  | 'ice'
  | 'thunder'
  | 'dark'
  | 'holy'
  | 'poison'
  | 'boulder';

export interface GridActorSnapshot {
  id: string;
  unitEntryId: string;
  team: Team;
  squadIndex: number;
  col: number;
  row: number;
  caseWidth: number;
  caseHeight: number;
  x: number;
  y: number;
  def: number;
  maxDef: number;
  alive: boolean;
  isLarva?: boolean;
  loadout: UnitLoadout;
  state: 'idle' | 'move' | 'attack' | 'cast' | 'dead';
  attackFlash: number;
  castProgress: number;
  reloadProgress: number;
  maxChargeTurns?: number;
  movedThisTurn: boolean;
  isFast: boolean;
  isReloading: boolean;
  isAiming: boolean;
  isGatheringMagic: boolean;
  attackVariant: 0 | 1 | 2;
  attackSeq: number;
}

export interface GridProjectileSnapshot {
  id: string;
  team: Team;
  visual: ProjectileVisual;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
}

export interface RoundSnapshot {
  phase: 'ready' | 'running' | 'victory' | 'defeat' | 'draw';
  elapsedSec: number;
  gridCols: number;
  gridRows: number;
  playerAlive: number;
  playerTotal: number;
  enemyAlive: number;
  enemyTotal: number;
  actors: GridActorSnapshot[];
  projectiles: GridProjectileSnapshot[];
  isSurvival?: boolean;
  survivalWave?: number;
  survivalEndless?: boolean;
  waveTransitionSec?: number;
}
