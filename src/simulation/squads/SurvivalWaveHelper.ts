import { pickSurvivalWaveArmy, type SurvivalArmyTemplate } from '../../data/survival.data';
import type { GridProjectileSnapshot, RoundSnapshot, SquadSpeed } from '../../shared/types';
import type { PendingRaiseEntry } from '../combat/DeathAndSummonEffects';
import type { ProjectileSim } from '../combat/ProjectileSim';
import { applyBattleStartEffects } from '../combat/StartAndTimedEffects';
import { GRID_COLS, GRID_ROWS, gridToWorldX, type GridActor } from '../units/GridActor';
import { deployTeamToGrid, type DeployEntry } from './ArmyDeployer';
import type { BattleGrid } from './BattleGrid';
import { BattleArmySim } from './BattleSquadSim';

export const WAVE_TRANSITION_SEC = 1.4;
export const MARCH_OFFSET_X = 320;

export function buildSurvivalEnemyEntries(
  army: SurvivalArmyTemplate,
  waveNum: number,
): DeployEntry[] {
  return army.placements.map((p, idx) => {
    const unit = army.units[p.unitIdx] ?? army.units[0];
    return {
      entryId: `surv_w${waveNum}_${idx}`,
      loadout: unit.loadout,
      quantity: 1,
      squadIndex: p.squadIndex,
      speed: army.squadSpeeds[p.squadIndex] ?? 'HOLD',
      exactCol: p.col,
      exactRow: p.row,
    };
  });
}

export function spawnSurvivalEnemyWave(params: {
  waveNum: number;
  withMarchIn: boolean;
  actors: GridActor[];
  grid: BattleGrid;
  army1: BattleArmySim;
  pendingRaises: PendingRaiseEntry[];
  projectiles: ProjectileSim;
  rng: () => number;
}): {
  army2: BattleArmySim;
  marchTargets: Array<{ actor: GridActor; targetX: number }>;
} {
  const { waveNum, withMarchIn, actors, grid, army1, pendingRaises, projectiles, rng } = params;

  for (let i = actors.length - 1; i >= 0; i -= 1) {
    if (actors[i].team === 'enemy') {
      grid.remove(actors[i]);
      actors.splice(i, 1);
    } else if (actors[i].alive) {
      actors[i].state = 'idle';
      actors[i].attackFlash = 0;
    }
  }
  for (let i = pendingRaises.length - 1; i >= 0; i -= 1) {
    if (pendingRaises[i].team === 'enemy') pendingRaises.splice(i, 1);
  }
  projectiles.clear();
  for (const sq of army1.squadQueue) sq.inBattleField = false;

  const { army, bonusDef } = pickSurvivalWaveArmy(waveNum, rng);
  const enemyActors = deployTeamToGrid(grid, 'enemy', buildSurvivalEnemyEntries(army, waveNum), {
    idPrefix: `enemy_w${waveNum}`,
    bonusDef,
  });
  actors.push(...enemyActors);

  const speeds: SquadSpeed[] =
    army.squadSpeeds.length === 5 ? [...army.squadSpeeds] : ['HOLD', 'HOLD', 'HOLD', 'HOLD', 'HOLD'];
  const army2 = new BattleArmySim('enemy', enemyActors, speeds, false);
  applyBattleStartEffects(enemyActors);

  if (!withMarchIn) {
    return { army2, marchTargets: [] };
  }

  const marchTargets = enemyActors.map((actor) => {
    const targetX = gridToWorldX(actor.col, actor.stats.caseWidth);
    actor.x = targetX + MARCH_OFFSET_X;
    actor.state = 'move';
    return { actor, targetX };
  });
  return { army2, marchTargets };
}

export function buildSurvivalSnapshot(params: {
  phase: RoundSnapshot['phase'];
  elapsedSec: number;
  actors: GridActor[];
  projectiles: GridProjectileSnapshot[];
  wave: number;
  endless: boolean;
  waveTransitionSec: number;
}): RoundSnapshot {
  let playerAlive = 0;
  let playerTotal = 0;
  let enemyAlive = 0;
  let enemyTotal = 0;
  for (const a of params.actors) {
    if (a.team === 'player') {
      playerTotal += 1;
      if (a.alive) playerAlive += 1;
    } else {
      enemyTotal += 1;
      if (a.alive) enemyAlive += 1;
    }
  }
  return {
    phase: params.phase,
    elapsedSec: params.elapsedSec,
    gridCols: GRID_COLS,
    gridRows: GRID_ROWS,
    playerAlive,
    playerTotal,
    enemyAlive,
    enemyTotal,
    actors: params.actors.map((a) => a.toSnapshot()),
    projectiles: params.projectiles,
    isSurvival: true,
    survivalWave: params.wave,
    survivalEndless: params.endless,
    waveTransitionSec: params.waveTransitionSec,
  };
}
