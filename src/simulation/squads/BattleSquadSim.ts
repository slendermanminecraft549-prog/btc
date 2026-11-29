import type { SquadSpeed, Team } from '../../shared/types';
import type { GridActor } from '../units/GridActor';
import type { BattleGrid } from './BattleGrid';
import { battleMoveInField, checkMoveStraight, speedToValue } from './SquadMover';

export function initialSquadPosition(team: Team, squadIndex: number): number {
  // Exact SWF BattleArmy.Init positions (lines 10368..10376):
  // TEAM1 (player): SQ1=18, SQ2=14, SQ3=10, SQ4=6, SQ5=2
  // TEAM2 (enemy):  SQ1=25, SQ2=29, SQ3=33, SQ4=37, SQ5=41
  return team === 'player' ? 18 - squadIndex * 4 : 25 + squadIndex * 4;
}

// Authentic port of com.battlecry.battle::BattleSquad
export class BattleSquadSim {
  public readonly id: number;
  public readonly team: Team;
  public position: number;
  public speed: SquadSpeed;
  public inBattleField = false;
  public units: GridActor[] = [];

  constructor(team: Team, id: number, speed: SquadSpeed, units: GridActor[]) {
    this.team = team;
    this.id = id;
    this.speed = speed;
    this.position = initialSquadPosition(team, id);
    this.units = units;
    this.reArrangeUnits();
  }

  public isEmpty(): boolean {
    return !this.units.some((u) => u.alive);
  }

  public pruneDead(): boolean {
    this.units = this.units.filter((u) => u.alive);
    if (this.units.length === 0) {
      this.speed = 'HOLD';
      return true;
    }
    return false;
  }

  // Authentic port of BattleSquad.ReArrangeUnit (frontmost units move first so they never block back rows)
  public reArrangeUnits(): void {
    this.units.sort((a, b) => {
      const fa = a.getFrontCol();
      const fb = b.getFrontCol();
      if (fa !== fb) {
        return this.team === 'player' ? fb - fa : fa - fb;
      }
      return a.row - b.row;
    });
  }

  // Authentic port of BattleSquad.Move & BattleSquad.Move2 (lines 14303..14573)
  public executeSquadMove(
    isSecondStep: boolean,
    effectiveSpeedVal: 0 | 1 | 2,
    grid: BattleGrid,
    enemyFrontUnits: GridActor[],
  ): boolean {
    if (isSecondStep && effectiveSpeedVal < 2) return false;
    this.reArrangeUnits();
    let anyMoved = false;

    if (this.inBattleField) {
      for (const u of this.units) {
        const withinClashEnvelope =
          this.team === 'player'
            ? u.getFrontCol() <= this.position + 2
            : u.getFrontCol() >= this.position - 2;
        if (withinClashEnvelope && battleMoveInField(u, grid, this.position, enemyFrontUnits)) {
          anyMoved = true;
        }
      }
      return anyMoved;
    }

    if (effectiveSpeedVal >= (isSecondStep ? 2 : 1)) {
      for (const u of this.units) {
        const withinSquadEnvelope =
          this.team === 'player'
            ? u.getFrontCol() <= this.position + 2
            : u.getFrontCol() >= this.position - 2;
        if (withinSquadEnvelope && checkMoveStraight(u, grid)) {
          anyMoved = true;
        }
      }
    }
    return anyMoved;
  }
}

// Authentic port of com.battlecry.battle::BattleArmy
export class BattleArmySim {
  public readonly team: Team;
  public readonly isSurvival: boolean;
  public squadQueue: BattleSquadSim[] = [];
  private nextBonusSquadId = 6;

  constructor(team: Team, allActors: GridActor[], squadSpeeds: SquadSpeed[], isSurvival = false) {
    this.team = team;
    this.isSurvival = isSurvival;
    for (let sqIdx = 0; sqIdx < 5; sqIdx += 1) {
      const sqActors = allActors.filter((a) => a.team === team && a.squadIndex === sqIdx);
      if (sqActors.length > 0) {
        const speed = squadSpeeds[sqIdx] ?? sqActors[0].speed;
        this.squadQueue.push(new BattleSquadSim(team, sqIdx, speed, sqActors));
      }
    }
    this.reArrangeSquads();
    this.promoteFrontHoldSquad();
  }

  private promoteFrontHoldSquad(): void {
    if (!this.isSurvival && this.squadQueue.length > 0 && this.squadQueue[0].speed === 'HOLD') {
      this.squadQueue[0].speed = 'SLOW';
    }
  }

  public promoteNextHoldSquad(): boolean {
    if (this.isSurvival) return false;
    const holdSq = this.squadQueue.find((sq) => sq.speed === 'HOLD');
    if (!holdSq) return false;
    holdSq.speed = 'SLOW';
    return true;
  }

  // Authentic port of BattleArmy.reArrangeSquad (frontmost squad at index 0)
  public reArrangeSquads(): void {
    this.squadQueue.sort((a, b) =>
      this.team === 'player' ? b.position - a.position : a.position - b.position,
    );
  }

  public createSummonSquad(position: number): BattleSquadSim {
    const sq = new BattleSquadSim(this.team, this.nextBonusSquadId, 'SLOW', []);
    this.nextBonusSquadId += 1;
    sq.position = position;
    this.squadQueue.push(sq);
    this.reArrangeSquads();
    if (this.squadQueue[0] === sq) {
      for (const other of this.squadQueue) {
        other.inBattleField = false;
      }
    }
    return sq;
  }

  public addSummonedActor(actor: GridActor, targetSquad?: BattleSquadSim): void {
    let sq = targetSquad ?? this.squadQueue.find((s) => s.id === actor.squadIndex);
    if (!sq) {
      sq = new BattleSquadSim(this.team, actor.squadIndex, actor.speed, [actor]);
      sq.position = actor.col;
      this.squadQueue.push(sq);
    } else {
      sq.units.push(actor);
      sq.reArrangeUnits();
    }
    this.reArrangeSquads();
    this.promoteFrontHoldSquad();
  }

  public updateUnits(): boolean {
    let frontSquadCleared = false;
    const surviving: BattleSquadSim[] = [];
    for (const sq of this.squadQueue) {
      const becameEmpty = sq.pruneDead();
      if (becameEmpty) {
        if (sq.inBattleField) frontSquadCleared = true;
      } else {
        surviving.push(sq);
      }
    }
    this.squadQueue = surviving;
    this.reArrangeSquads();
    this.promoteFrontHoldSquad();
    return frontSquadCleared;
  }

  // Authentic port of BattleArmy.CanMove (lines 10210..10283): maintains >3 position gap!
  public canMove(queueIdx: number, enemyFrontSquad?: BattleSquadSim): boolean {
    const myPos = this.squadQueue[queueIdx].position;
    let limitPos: number;
    if (queueIdx === 0) {
      if (!enemyFrontSquad) return false;
      limitPos = enemyFrontSquad.position;
    } else {
      limitPos = this.squadQueue[queueIdx - 1].position;
    }
    return this.team === 'player' ? limitPos - myPos > 3 : myPos - limitPos > 3;
  }

  // Authentic port of BattleArmy.Move & BattleArmy.Move2 (lines 11116 & 11416)
  public executeArmyMove(
    isSecondStep: boolean,
    grid: BattleGrid,
    enemyArmy: BattleArmySim,
    forceAdvanceHold: boolean,
  ): boolean {
    let anyMoved = false;
    const enemyFront = enemyArmy.squadQueue[0];
    const enemyFrontUnits = enemyFront ? enemyFront.units : [];

    for (let i = 0; i < this.squadQueue.length; i += 1) {
      const sq = this.squadQueue[i];
      const baseVal = speedToValue(sq.speed);
      const effVal: 0 | 1 | 2 =
        forceAdvanceHold && baseVal === 0 && !isSecondStep ? 1 : baseVal;

      if (this.canMove(i, enemyFront)) {
        if (this.isSurvival) return anyMoved;
        if (effVal >= (isSecondStep ? 2 : 1)) {
          if (!sq.inBattleField) {
            sq.position += this.team === 'player' ? 1 : -1;
          }
          if (sq.executeSquadMove(isSecondStep, effVal, grid, enemyFrontUnits)) {
            anyMoved = true;
          }
        }
      } else if (sq.inBattleField) {
        if (sq.executeSquadMove(isSecondStep, effVal, grid, enemyFrontUnits)) {
          anyMoved = true;
        }
      }
    }
    return anyMoved;
  }
}
