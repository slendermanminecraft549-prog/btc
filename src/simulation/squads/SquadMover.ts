import type { SquadSpeed } from '../../shared/types';
import { GRID_COLS, GRID_ROWS, type GridActor } from '../units/GridActor';
import type { BattleGrid } from './BattleGrid';

export function speedToValue(speed: SquadSpeed): 0 | 1 | 2 {
  if (speed === 'FAST') return 2;
  if (speed === 'SLOW') return 1;
  return 0;
}

// Authentic port of SWF BC_Actor.CheckMoveRight / CheckMoveLeft (lines 8641 & 3496)
export function checkMoveStraight(actor: GridActor, grid: BattleGrid): boolean {
  if (!actor.alive) return false;
  const dir = actor.team === 'player' ? 1 : -1;
  const nextCol = actor.col + dir;
  if (nextCol < 0 || nextCol + actor.stats.caseWidth > GRID_COLS) return false;
  return grid.move(actor, nextCol, actor.row);
}

// Authentic port of SWF BC_Actor.FindNearestEnnemy (lines 2696..2759)
export function findNearestEnemyInSquad(
  actor: GridActor,
  enemySquadUnits: GridActor[],
): GridActor | null {
  let best: GridActor | null = null;
  let bestDist = Infinity;
  for (const e of enemySquadUnits) {
    if (!e.alive || e.team === actor.team) continue;
    const d = Math.hypot(e.x - actor.x, e.y - actor.y);
    if (d < bestDist) {
      bestDist = d;
      best = e;
    }
  }
  return best;
}

// Authentic port of SWF BC_Actor.CheckAttackRight / CheckAttackLeft (lines 5680 & 3588)
export function checkAttackRay(actor: GridActor, grid: BattleGrid): GridActor | null {
  if (!actor.alive) return null;
  const dir = actor.team === 'player' ? 1 : -1;
  const frontCol = actor.getFrontCol();
  const range = actor.stats.rangeCases;

  // Primary horizontal ray across unit's occupied rows (dist = 1..range)
  for (let rOff = 0; rOff < actor.stats.caseHeight; rOff += 1) {
    const r = actor.row + rOff;
    for (let dist = 1; dist <= range; dist += 1) {
      const c = frontCol + dir * dist;
      if (c < 0 || c >= GRID_COLS) break;
      const occ = grid.getAt(c, r);
      if (occ && occ.team !== actor.team) {
        return occ;
      }
    }
  }

  // Close-quarters diagonal reach at dist=1 if row is occupied by an ally on the clash column
  if (range <= 2) {
    const c = frontCol + dir;
    for (const r of [actor.row - 1, actor.row + actor.stats.caseHeight]) {
      if (r >= 0 && r < GRID_ROWS) {
        const occ = grid.getAt(c, r);
        if (occ && occ.team !== actor.team) return occ;
      }
    }
  }

  return null;
}

// Authentic port of SWF BC_Actor.BattleMoveRight / BattleMoveLeft (lines 8343 & 3275)
export function battleMoveInField(
  actor: GridActor,
  grid: BattleGrid,
  mySquadPos: number,
  enemySquadUnits: GridActor[],
): boolean {
  if (!actor.alive) return false;
  const dir = actor.team === 'player' ? 1 : -1;
  const myFrontCol = actor.getFrontCol();
  const squadFrontCol = actor.team === 'player' ? mySquadPos + 2 : mySquadPos;

  // 1. Exact SWF BattleMoveRight/Left check: if an enemy stands directly in front, hold & strike!
  for (let rOff = 0; rOff < actor.stats.caseHeight; rOff += 1) {
    const frontOcc = grid.getAt(myFrontCol + dir, actor.row + rOff);
    if (frontOcc && frontOcc.team !== actor.team) return false;
  }

  // 2. Locate nearest living enemy in opposing front squad
  const nearestEnemy = findNearestEnemyInSquad(actor, enemySquadUnits);
  if (!nearestEnemy) return false;

  // 3. Locate nearest open slot on our Squad's front clash column
  const nearestFront = grid.checkForNearestFrontCase(
    actor.row,
    squadFrontCol,
    actor.stats.caseWidth,
    actor.stats.caseHeight,
    actor.team,
    actor,
  );

  let moveCol = 0;
  let moveRow = 0;
  const isBehindFrontCol =
    actor.team === 'player' ? myFrontCol < squadFrontCol : myFrontCol > squadFrontCol;

  if (isBehindFrontCol) {
    // Subcase A: Unit is in back/mid column of engaged Squad -> step forward or fan vertically to open front slot
    if (nearestFront) {
      const dy = nearestFront.row - actor.row;
      const dx = (nearestFront.col - actor.col) * dir;
      if (
        dx > 0 &&
        grid.canOccupy(actor.col + dir, actor.row, actor.stats.caseWidth, actor.stats.caseHeight, actor)
      ) {
        moveCol = dir;
      } else if (dy < 0) {
        moveRow = -1;
      } else if (dy > 0) {
        moveRow = 1;
      }
    } else {
      moveCol = dir;
    }
  } else {
    // Subcase B: Unit is ON the Squad's front clash column -> slide UP/DOWN along the clash line!
    const dy = nearestEnemy.row - actor.row;
    if (dy < 0) moveRow = -1;
    else if (dy > 0) moveRow = 1;
  }

  if (moveCol === 0 && moveRow === 0) return false;
  return grid.move(actor, actor.col + moveCol, actor.row + moveRow);
}
