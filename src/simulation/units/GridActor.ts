import type {
  ComputedUnitStats,
  DamageMap,
  GridActorSnapshot,
  SquadSpeed,
  Team,
  UnitLoadout,
} from '../../shared/types';
import { computeUnitStats } from './EquipmentStats';

// Authentic SWF Grid dimensions: 46 cols x 6 rows fitting cleanly on a single 800x600 screen
export const GRID_COLS = 46;
export const GRID_ROWS = 6;
export const CASE_W = 17.2;
export const CASE_H = 34;
export const GRID_ORIGIN_X = 4.4;
export const GRID_ORIGIN_Y = 276;

export function gridToWorldX(col: number, caseWidth = 1): number {
  return GRID_ORIGIN_X + (col + caseWidth * 0.5) * CASE_W;
}

export function gridToWorldY(row: number, caseHeight = 1): number {
  return GRID_ORIGIN_Y + (row + caseHeight * 0.5) * CASE_H;
}

export class GridActor {
  public readonly id: string;
  public readonly unitEntryId: string;
  public readonly team: Team;
  public readonly squadIndex: number;
  public readonly speed: SquadSpeed;
  public loadout: UnitLoadout;
  public stats: ComputedUnitStats;

  public col: number;
  public row: number;
  public x: number;
  public y: number;

  public startX: number;
  public startY: number;
  public targetX: number;
  public targetY: number;

  public def: number;
  public maxDef: number;
  public alive = true;
  public deathHandled = false;
  public state: GridActorSnapshot['state'] = 'idle';

  public movedThisTurn = false;
  public canAttackThisTurn = false;
  public focusTargetId: string | null = null;
  public chargeTurns: number;
  public maxChargeTurns: number;
  public readonly baseMaxChargeTurns: number;
  public attackCounter = 0;
  public attackSeq = 0;
  public activeTurns = 0;
  public larvaTurns = 0;
  public selfDestructTurns = 0;
  public bonusAttacks: DamageMap = {};
  public attackFlash = 0;

  constructor(params: {
    id: string;
    unitEntryId: string;
    team: Team;
    squadIndex: number;
    speed: SquadSpeed;
    loadout: UnitLoadout;
    col: number;
    row: number;
    bonusDef: number;
  }) {
    this.id = params.id;
    this.unitEntryId = params.unitEntryId;
    this.team = params.team;
    this.squadIndex = params.squadIndex;
    this.speed = params.speed;
    this.loadout = params.loadout;
    this.stats = computeUnitStats(params.loadout);

    this.col = params.col;
    this.row = params.row;
    this.x = gridToWorldX(this.col, this.stats.caseWidth);
    this.y = gridToWorldY(this.row, this.stats.caseHeight);
    this.startX = this.x;
    this.startY = this.y;
    this.targetX = this.x;
    this.targetY = this.y;

    this.maxDef = Math.max(1, this.stats.maxDef + params.bonusDef);
    this.def = this.maxDef;
    this.selfDestructTurns = this.stats.timedSelfDestructSec;
    if (this.stats.timedEffects.some((t) => t.kind === 'larva_morph')) {
      this.larvaTurns = 20;
    }

    if (this.stats.isCaster) {
      this.maxChargeTurns = Math.max(2, Math.round(this.stats.castingTimeSec));
      this.chargeTurns = this.maxChargeTurns;
      this.baseMaxChargeTurns = Math.round(this.stats.unclampedChargeSec ?? this.maxChargeTurns);
    } else if (this.stats.isRanged) {
      this.maxChargeTurns = Math.max(2, Math.round(this.stats.reloadTimeSec));
      this.chargeTurns = 0;
      this.baseMaxChargeTurns = Math.round(this.stats.unclampedChargeSec ?? this.maxChargeTurns);
    } else {
      this.maxChargeTurns = 1;
      this.chargeTurns = 0;
      this.baseMaxChargeTurns = 1;
    }
  }

  public getFrontCol(): number {
    return this.team === 'player' ? this.col + this.stats.caseWidth - 1 : this.col;
  }

  public beginTurn(): void {
    this.x = gridToWorldX(this.col, this.stats.caseWidth);
    this.y = gridToWorldY(this.row, this.stats.caseHeight);
    this.startX = this.x;
    this.startY = this.y;
    this.targetX = this.x;
    this.targetY = this.y;
    this.movedThisTurn = false;
    this.canAttackThisTurn = false;
    this.focusTargetId = null;
  }

  public recordMoveTarget(): void {
    this.movedThisTurn = true;
    this.targetX = gridToWorldX(this.col, this.stats.caseWidth);
    this.targetY = gridToWorldY(this.row, this.stats.caseHeight);
  }

  public interpolateTurn(perc01: number): void {
    const t = Math.max(0, Math.min(1, perc01));
    this.x = this.startX + (this.targetX - this.startX) * t;
    this.y = this.startY + (this.targetY - this.startY) * t;
  }

  public applyDamage(amount: number): boolean {
    if (!this.alive) return false;
    this.def = Math.max(0, this.def - amount);
    if (this.def <= 0) {
      this.alive = false;
      this.state = 'dead';
      return true;
    }
    return false;
  }

  public recoverDef(amount: number): number {
    if (!this.alive || this.def >= this.maxDef) return 0;
    const before = this.def;
    this.def = Math.min(this.maxDef, this.def + amount);
    return this.def - before;
  }

  public toSnapshot(): GridActorSnapshot {
    const castProgress =
      this.stats.isCaster && this.maxChargeTurns > 0
        ? Math.max(0, Math.min(1, 1 - this.chargeTurns / this.maxChargeTurns))
        : 0;
    const reloadProgress =
      this.stats.isRanged && this.maxChargeTurns > 0 && this.chargeTurns > 0
        ? Math.max(0, Math.min(1, 1 - this.chargeTurns / this.maxChargeTurns))
        : 0;
    const isReloading = this.stats.isRanged && !this.stats.isCaster && this.chargeTurns > 0;
    const isAiming =
      this.stats.isRanged &&
      !this.stats.isCaster &&
      this.chargeTurns === 0 &&
      this.canAttackThisTurn &&
      (this.stats.weaponKind === 'bow' || this.stats.weaponKind === 'musket');
    const isGatheringMagic = this.stats.isCaster && this.chargeTurns > 0;

    return {
      id: this.id,
      unitEntryId: this.unitEntryId,
      team: this.team,
      squadIndex: this.squadIndex,
      col: this.col,
      row: this.row,
      caseWidth: this.stats.caseWidth,
      caseHeight: this.stats.caseHeight,
      x: this.x,
      y: this.y,
      def: Math.ceil(this.def),
      maxDef: this.maxDef,
      alive: this.alive,
      isLarva: this.larvaTurns > 0,
      loadout: this.loadout,
      state: this.state,
      attackFlash: this.attackFlash,
      castProgress,
      reloadProgress,
      maxChargeTurns: this.maxChargeTurns,
      movedThisTurn: this.movedThisTurn,
      isFast: this.speed === 'FAST',
      isReloading,
      isAiming,
      isGatheringMagic,
      attackVariant: (this.attackCounter % 3) as 0 | 1 | 2,
      attackSeq: this.attackSeq,
    };
  }
}
