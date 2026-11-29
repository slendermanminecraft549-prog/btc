import type { Team } from '../../shared/types';
import { GRID_COLS, GRID_ROWS, type GridActor } from '../units/GridActor';

export class BattleGrid {
  private cells: Array<Array<GridActor | null>> = [];

  constructor() {
    this.clear();
  }

  public clear(): void {
    this.cells = Array.from({ length: GRID_ROWS }, () =>
      Array.from({ length: GRID_COLS }, () => null),
    );
  }

  public isInBounds(col: number, row: number, w = 1, h = 1): boolean {
    return col >= 0 && row >= 0 && col + w <= GRID_COLS && row + h <= GRID_ROWS;
  }

  public canOccupy(
    col: number,
    row: number,
    w: number,
    h: number,
    ignoreActor?: GridActor,
  ): boolean {
    if (!this.isInBounds(col, row, w, h)) return false;
    for (let r = row; r < row + h; r += 1) {
      for (let c = col; c < col + w; c += 1) {
        const occ = this.cells[r][c];
        if (occ && occ !== ignoreActor && occ.alive) return false;
      }
    }
    return true;
  }

  public place(actor: GridActor): boolean {
    if (
      !this.canOccupy(actor.col, actor.row, actor.stats.caseWidth, actor.stats.caseHeight, actor)
    ) {
      return false;
    }
    for (let r = actor.row; r < actor.row + actor.stats.caseHeight; r += 1) {
      for (let c = actor.col; c < actor.col + actor.stats.caseWidth; c += 1) {
        this.cells[r][c] = actor;
      }
    }
    return true;
  }

  public remove(actor: GridActor): void {
    for (let r = 0; r < GRID_ROWS; r += 1) {
      for (let c = 0; c < GRID_COLS; c += 1) {
        if (this.cells[r][c] === actor) {
          this.cells[r][c] = null;
        }
      }
    }
  }

  public move(actor: GridActor, nextCol: number, nextRow: number): boolean {
    if (
      !this.canOccupy(nextCol, nextRow, actor.stats.caseWidth, actor.stats.caseHeight, actor)
    ) {
      return false;
    }
    this.remove(actor);
    actor.col = nextCol;
    actor.row = nextRow;
    this.place(actor);
    actor.recordMoveTarget();
    return true;
  }

  public getAt(col: number, row: number): GridActor | null {
    if (!this.isInBounds(col, row)) return null;
    const occ = this.cells[row][col];
    return occ && occ.alive ? occ : null;
  }

  // Authentic port of SWF Grid.CheckForNearestFrontCase (lines 9446..9565)
  public checkForNearestFrontCase(
    fromRow: number,
    frontCol: number,
    caseWidth: number,
    caseHeight: number,
    team: Team,
    ignoreActor?: GridActor,
  ): { col: number; row: number } | null {
    const targetCol = team === 'player' ? frontCol - (caseWidth - 1) : frontCol;
    for (let offset = 0; offset < GRID_ROWS; offset += 1) {
      const rDown = fromRow + offset;
      if (rDown <= GRID_ROWS - caseHeight && this.canOccupy(targetCol, rDown, caseWidth, caseHeight, ignoreActor)) {
        return { col: targetCol, row: rDown };
      }
      const rUp = fromRow - offset;
      if (rUp >= 0 && this.canOccupy(targetCol, rUp, caseWidth, caseHeight, ignoreActor)) {
        return { col: targetCol, row: rUp };
      }
    }
    return null;
  }

  // Authentic port of SWF Grid.ReturnFreePosition (battle_disasm.txt lines 9012..9100)
  public returnFreePositionInSquad(
    squadPos: number,
    team: Team,
  ): { col: number; row: number } | null {
    if (squadPos < 0 || squadPos > GRID_COLS - 3) return null;
    const localCols = team === 'player' ? [2, 1, 0] : [0, 1, 2];
    for (const lc of localCols) {
      const col = squadPos + lc;
      for (let row = 0; row < GRID_ROWS; row += 1) {
        if (this.canOccupy(col, row, 1, 1)) {
          return { col, row };
        }
      }
    }
    return null;
  }

  public getActorsInColumnRange(minCol: number, maxCol: number): GridActor[] {
    const found = new Set<GridActor>();
    const c0 = Math.max(0, minCol);
    const c1 = Math.min(GRID_COLS - 1, maxCol);
    for (let r = 0; r < GRID_ROWS; r += 1) {
      for (let c = c0; c <= c1; c += 1) {
        const occ = this.cells[r][c];
        if (occ && occ.alive) found.add(occ);
      }
    }
    return Array.from(found);
  }
}
