import type { Team } from '../../shared/types';
import { GRID_COLS, GRID_ROWS } from '../units/GridActor';
import type { BattleGrid } from './BattleGrid';
import type { BattleArmySim, BattleSquadSim } from './BattleSquadSim';

export interface SummonPlacement {
  squad: BattleSquadSim;
  col: number;
  row: number;
}

export function findNearestFreeCell(
  grid: BattleGrid,
  nearCol: number,
  nearRow: number,
  team: Team,
): { col: number; row: number } | null {
  const backStep = team === 'player' ? -1 : 1;
  for (let dc = 0; dc < GRID_COLS; dc += 1) {
    const candidates = dc === 0 ? [nearCol] : [nearCol + backStep * dc, nearCol - backStep * dc];
    for (const c of candidates) {
      if (c < 0 || c >= GRID_COLS) continue;
      for (let dr = 0; dr < GRID_ROWS; dr += 1) {
        for (const r of dr === 0 ? [nearRow] : [nearRow + dr, nearRow - dr]) {
          if (r >= 0 && r < GRID_ROWS && grid.canOccupy(c, r, 1, 1)) {
            return { col: c, row: r };
          }
        }
      }
    }
  }
  return null;
}

// Authentic port of SWF BattleArmy::PushSummon & CreateSummon (battle_disasm.txt lines 10517..10843)
export function findSummonSquadAndCell(
  myArmy: BattleArmySim,
  enemyArmy: BattleArmySim,
  grid: BattleGrid,
): SummonPlacement | null {
  const enemyFront = enemyArmy.squadQueue[0];
  if (!enemyFront) return null;

  const isPlayer = myArmy.team === 'player';
  const isValidPosForTeam = (pos: number): boolean => {
    if (pos < 0 || pos > GRID_COLS - 3) return false;
    return isPlayer ? pos <= enemyFront.position - 3 : pos >= enemyFront.position + 3;
  };

  const tryNewSquad = (pos: number): SummonPlacement | null => {
    if (!isValidPosForTeam(pos)) return null;
    const cell = grid.returnFreePositionInSquad(pos, myArmy.team);
    if (!cell) return null;
    const squad = myArmy.createSummonSquad(pos);
    return { squad, col: cell.col, row: cell.row };
  };

  const tryExistingSquad = (sq: BattleSquadSim): SummonPlacement | null => {
    const cell = grid.returnFreePositionInSquad(sq.position, myArmy.team);
    if (!cell) return null;
    return { squad: sq, col: cell.col, row: cell.row };
  };

  // Empty queue fallback (e.g. all original allied squads died and a delayed raise triggers)
  if (myArmy.squadQueue.length === 0) {
    let pos = isPlayer
      ? Math.max(0, Math.min(19, enemyFront.position - 3))
      : Math.min(GRID_COLS - 3, Math.max(24, enemyFront.position + 3));
    const backStep = isPlayer ? -1 : 1;
    while (pos >= 0 && pos <= GRID_COLS - 3) {
      const placed = tryNewSquad(pos);
      if (placed) return placed;
      pos += backStep;
    }
    return null;
  }

  for (let i = 0; i < myArmy.squadQueue.length; i += 1) {
    const sq = myArmy.squadQueue[i];
    if (isPlayer) {
      if (i === 0) {
        if (enemyFront.position < 22) {
          if (enemyFront.position - sq.position >= 6) {
            const placed = tryNewSquad(enemyFront.position - 3);
            if (placed) return placed;
          }
        } else if (22 - sq.position >= 6) {
          const placed = tryNewSquad(19);
          if (placed) return placed;
        }
      } else if (myArmy.squadQueue[i - 1].position - sq.position >= 6) {
        const placed = tryNewSquad(myArmy.squadQueue[i - 1].position - 3);
        if (placed) return placed;
      }

      const existing = tryExistingSquad(sq);
      if (existing) return existing;

      if (i === myArmy.squadQueue.length - 1 && sq.position >= 3) {
        const placed = tryNewSquad(sq.position - 3);
        if (placed) return placed;
      }
    } else {
      if (i === 0) {
        if (enemyFront.position >= 22) {
          if (sq.position - enemyFront.position >= 6) {
            const placed = tryNewSquad(enemyFront.position + 3);
            if (placed) return placed;
          }
        } else if (sq.position - 24 >= 6) {
          const placed = tryNewSquad(24);
          if (placed) return placed;
        }
      } else if (sq.position - myArmy.squadQueue[i - 1].position >= 6) {
        const placed = tryNewSquad(myArmy.squadQueue[i - 1].position + 3);
        if (placed) return placed;
      }

      const existing = tryExistingSquad(sq);
      if (existing) return existing;

      if (i === myArmy.squadQueue.length - 1 && sq.position <= 40) {
        const placed = tryNewSquad(sq.position + 3);
        if (placed) return placed;
      }
    }
  }

  return null;
}
