import type {
  ActStageDef,
  ArmyPreset,
  CampaignSaveV2,
  OpponentArmySpec,
  SquadSpeed,
  SquadUnitEntry,
  Team,
  UnitLoadout,
} from '../../shared/types';
import { getActiveArmy, isSquadActiveInArmy } from '../economy/SquadGridPlacer';
import { computeUnitStats } from '../units/EquipmentStats';
import { GRID_ROWS, GridActor } from '../units/GridActor';
import type { BattleGrid } from './BattleGrid';
import { initialSquadPosition } from './BattleSquadSim';

export interface DeployEntry {
  entryId: string;
  loadout: UnitLoadout;
  quantity: number;
  squadIndex: number;
  speed: SquadSpeed;
  colPreference?: 0 | 1 | 2;
  exactCol?: 0 | 1 | 2;
  exactRow?: number;
}

export function buildPresetDeployPlan(
  preset: ArmyPreset,
  units: SquadUnitEntry[],
  armyIdx = 0,
  fallbackSpeeds?: SquadSpeed[],
): { entries: DeployEntry[]; speeds: SquadSpeed[] } {
  const entries: DeployEntry[] = [];
  for (let sqIdx = 0; sqIdx < preset.squads.length; sqIdx += 1) {
    if (!isSquadActiveInArmy(armyIdx, sqIdx)) continue;
    const speed = preset.squadSpeeds[sqIdx] ?? fallbackSpeeds?.[sqIdx] ?? 'SLOW';
    for (const p of preset.squads[sqIdx]) {
      const u = units.find((x) => x.id === p.unitId);
      if (!u) continue;
      entries.push({
        entryId: u.id,
        loadout: u.loadout,
        quantity: 1,
        squadIndex: sqIdx,
        speed,
        exactCol: p.col,
        exactRow: p.row,
      });
    }
  }
  const speeds = preset.squadSpeeds.map((sp, i) => (isSquadActiveInArmy(armyIdx, i) ? sp : 'HOLD'));
  return { entries, speeds };
}

export function buildOpponentDeployPlan(opponent: OpponentArmySpec): {
  entries: DeployEntry[];
  speeds: SquadSpeed[];
} {
  return buildPresetDeployPlan(
    opponent.preset,
    opponent.units,
    opponent.pointCap === 500 ? 4 : 0,
  );
}

export function buildPlayerDeployPlan(
  save: CampaignSaveV2,
  armyIndexOverride?: number,
): {
  entries: DeployEntry[];
  speeds: SquadSpeed[];
} {
  if (Array.isArray(save.armies) && save.armies.length > 0) {
    const armyIdx = armyIndexOverride ?? save.activeArmyIndex ?? 0;
    const preset = save.armies[armyIdx] ?? getActiveArmy(save);
    const presetUnits = preset.units ?? save.units;
    const { entries } = buildPresetDeployPlan(preset, presetUnits, armyIdx, save.squadSpeeds);
    const hasLegacyDirectOverride =
      entries.length === 0 && presetUnits.some((u) => u.squadIndex !== null);
    if (!hasLegacyDirectOverride) {
      return { entries, speeds: [...preset.squadSpeeds] };
    }
  }

  return {
    entries: save.units
      .filter((u): u is typeof u & { squadIndex: number } => u.squadIndex !== null)
      .map((u) => ({
        entryId: u.id,
        loadout: u.loadout,
        quantity: u.quantity,
        squadIndex: u.squadIndex,
        speed: save.squadSpeeds[u.squadIndex] ?? 'SLOW',
        colPreference: u.colPreference,
      })),
    speeds: [...save.squadSpeeds],
  };
}

export function buildStageEnemyDeployPlan(stage: ActStageDef): {
  entries: DeployEntry[];
  speeds: SquadSpeed[];
} {
  if (stage.enemyArmy) {
    const speeds = [...stage.enemyArmy.squadSpeeds];
    const entries: DeployEntry[] = stage.enemyArmy.placements.map((p, idx) => ({
      entryId: `enemy_${idx}`,
      loadout: stage.enemyArmy!.units[p.unitIdx].loadout,
      quantity: 1,
      squadIndex: p.squadIndex,
      speed: speeds[p.squadIndex] ?? 'HOLD',
      exactCol: p.col,
      exactRow: p.row,
    }));
    return { entries, speeds };
  }
  const speeds: SquadSpeed[] = ['SLOW', 'SLOW', 'SLOW', 'SLOW', 'SLOW'];
  for (const e of stage.enemies) speeds[e.squadIndex] = e.speed;
  const entries: DeployEntry[] = stage.enemies.map((e, idx) => ({
    entryId: `enemy_${idx}`,
    loadout: e.loadout,
    quantity: e.quantity,
    squadIndex: e.squadIndex,
    speed: e.speed,
  }));
  return { entries, speeds };
}

export function deployTeamToGrid(
  grid: BattleGrid,
  team: Team,
  entries: DeployEntry[],
  opts?: { idPrefix?: string; bonusDef?: number },
): GridActor[] {
  const deployed: GridActor[] = [];
  const idPrefix = opts?.idPrefix ?? team;
  const bonusDef = opts?.bonusDef ?? 0;
  let seq = 0;

  for (const entry of entries) {
    const stats = computeUnitStats(entry.loadout);
    const squadPos = initialSquadPosition(team, entry.squadIndex);

    if (entry.exactCol !== undefined && entry.exactRow !== undefined) {
      const exactBattleCol =
        team === 'player'
          ? squadPos + entry.exactCol - (stats.caseWidth - 1)
          : squadPos + (2 - entry.exactCol);
      if (grid.canOccupy(exactBattleCol, entry.exactRow, stats.caseWidth, stats.caseHeight)) {
        const actor = new GridActor({
          id: `${idPrefix}_${++seq}`,
          unitEntryId: entry.entryId,
          team,
          squadIndex: entry.squadIndex,
          speed: entry.speed,
          loadout: entry.loadout,
          col: exactBattleCol,
          row: entry.exactRow,
          bonusDef,
        });
        if (grid.place(actor)) deployed.push(actor);
        continue;
      }
    }

    const defaultOrder: Array<0 | 1 | 2> = [2, 1, 0];
    const localOrder =
      entry.colPreference !== undefined
        ? [entry.colPreference, ...defaultOrder.filter((c) => c !== entry.colPreference)]
        : defaultOrder;

    const candidateCols = localOrder.map((lc) =>
      team === 'player' ? squadPos + lc : squadPos + (2 - lc),
    );

    for (let i = 0; i < entry.quantity; i += 1) {
      const spot = findSquadSpawnSpot(
        grid,
        candidateCols,
        squadPos,
        stats.caseWidth,
        stats.caseHeight,
        team,
      );
      if (!spot) break;
      const actor = new GridActor({
        id: `${idPrefix}_${++seq}`,
        unitEntryId: entry.entryId,
        team,
        squadIndex: entry.squadIndex,
        speed: entry.speed,
        loadout: entry.loadout,
        col: spot.col,
        row: spot.row,
        bonusDef,
      });
      if (grid.place(actor)) {
        deployed.push(actor);
      }
    }
  }

  return deployed;
}

function findSquadSpawnSpot(
  grid: BattleGrid,
  candidateCols: number[],
  squadPos: number,
  w: number,
  h: number,
  team: Team,
): { col: number; row: number } | null {
  for (const frontOrCol of candidateCols) {
    const tryCol =
      team === 'player'
        ? Math.max(squadPos, frontOrCol - (w - 1))
        : Math.min(squadPos + 3 - w, frontOrCol);
    if (tryCol < 0) continue;
    for (let row = 0; row <= GRID_ROWS - h; row += 1) {
      if (grid.canOccupy(tryCol, row, w, h)) {
        return { col: tryCol, row };
      }
    }
  }
  return null;
}
