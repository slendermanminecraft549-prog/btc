import { t } from '../../i18n';
import type {
  ArmyPreset,
  CampaignSaveV2,
  PlacedSquadUnit,
  SquadSpeed,
  SquadUnitEntry,
  UnitLoadout,
} from '../../shared/types';
import { computeUnitStats } from '../units/EquipmentStats';
import { isActUnlocked } from './CampaignProgressHelper';

export const ARMY_PRESET_COUNT = 5;
export const SQUAD_COUNT = 5;
export const SQUAD_COLS = 3;
export const SQUAD_ROWS = 6;
export const MAX_CASES_PER_SQUAD = SQUAD_COLS * SQUAD_ROWS;

export function getArmyMaxPoints(armyIndex: number): number {
  return armyIndex === 4 ? 500 : 1000;
}

export function isArmySlotUnlocked(save: CampaignSaveV2, armyIndex: number): boolean {
  if (armyIndex <= 0) return armyIndex === 0;
  if (armyIndex >= ARMY_PRESET_COUNT) return false;
  return isActUnlocked(save, 1, 2) || (save.completedStages?.includes(9) ?? false);
}

export function isSquadActiveInArmy(armyIndex: number, squadIndex: number): boolean {
  if (squadIndex < 0 || squadIndex >= SQUAD_COUNT) return false;
  return armyIndex === 4 ? squadIndex === 2 || squadIndex === 3 : true;
}

export function computeUnitPointCost(loadout: UnitLoadout): number {
  return computeUnitStats(loadout).pointValue;
}

export function getFootprintCells(
  col: number,
  row: number,
  w: number,
  h: number,
): { validBounds: boolean; cells: Array<{ col: number; row: number }> } {
  const validBounds = col - (w - 1) >= 0 && col < SQUAD_COLS && row >= 0 && row + h <= SQUAD_ROWS;
  const cells: Array<{ col: number; row: number }> = [];
  for (let dx = 0; dx < w; dx += 1) {
    for (let dy = 0; dy < h; dy += 1) {
      const c = col - dx;
      const r = row + dy;
      if (c >= 0 && c < SQUAD_COLS && r >= 0 && r < SQUAD_ROWS) cells.push({ col: c, row: r });
    }
  }
  return { validBounds, cells };
}

export function ensureSaveArmies(save: CampaignSaveV2): ArmyPreset[] {
  if (!Array.isArray(save.armies) || save.armies.length !== ARMY_PRESET_COUNT) {
    const defSpd: SquadSpeed[] = ['SLOW', 'SLOW', 'HOLD', 'HOLD', 'HOLD'];
    const presets: ArmyPreset[] = Array.from({ length: ARMY_PRESET_COUNT }, (_, idx) => ({
      name: idx === 4 ? 'Đội Hình 5' : `Đội Hình ${idx + 1}`,
      squadSpeeds: idx === 0 ? [...save.squadSpeeds] : [...defSpd],
      squads: Array.from({ length: SQUAD_COUNT }, () => []),
      units: idx === 0 ? save.units : [],
    }));
    save.armies = presets;
    save.activeArmyIndex = 0;
    for (const u of save.units) {
      if (u.squadIndex !== null && u.squadIndex >= 0 && u.squadIndex < SQUAD_COUNT) {
        autoFillUnitIntoSquad(save, presets[0], u, u.squadIndex, u.quantity, u.colPreference);
      }
    }
  }
  if (
    save.activeArmyIndex === undefined ||
    save.activeArmyIndex < 0 ||
    save.activeArmyIndex >= ARMY_PRESET_COUNT ||
    !isArmySlotUnlocked(save, save.activeArmyIndex)
  ) {
    save.activeArmyIndex = 0;
  }
  const activeIdx = save.activeArmyIndex ?? 0;
  for (let i = 0; i < save.armies.length; i += 1) {
    if (!Array.isArray(save.armies[i].units)) save.armies[i].units = i === activeIdx ? save.units : [];
  }
  save.armies[activeIdx].units = save.units;
  return save.armies;
}

export function autoFillUnitIntoSquad(
  save: CampaignSaveV2,
  preset: ArmyPreset,
  unit: SquadUnitEntry,
  squadIndex: number,
  count: number,
  preferredCol?: 0 | 1 | 2,
): number {
  const st = computeUnitStats(unit.loadout);
  const baseOrder: Array<0 | 1 | 2> = [2, 1, 0];
  const cols = preferredCol !== undefined ? [preferredCol, ...baseOrder.filter((c) => c !== preferredCol)] : baseOrder;
  let placed = 0;
  for (const col of cols) {
    for (let row = 0; row < SQUAD_ROWS && placed < count; row += 1) {
      if (canPlaceInPresetSquad(save, preset, 0, squadIndex, unit.id, col, row, st.caseWidth, st.caseHeight).ok) {
        preset.squads[squadIndex].push({ unitId: unit.id, col, row });
        placed += 1;
      }
    }
  }
  return placed;
}

export function getActiveArmy(save: CampaignSaveV2): ArmyPreset {
  return ensureSaveArmies(save)[save.activeArmyIndex ?? 0];
}

export function countPlacedInPreset(preset: ArmyPreset, unitId: string): number {
  return preset.squads.reduce((sum, sq) => sum + sq.filter((p) => p.unitId === unitId).length, 0);
}

export function getAvailableUnitCount(save: CampaignSaveV2, unitId: string): number {
  const unit = save.units.find((u) => u.id === unitId);
  return unit ? Math.max(0, unit.quantity - countPlacedInPreset(getActiveArmy(save), unitId)) : 0;
}

export function getUsedArmyPoints(save: CampaignSaveV2, preset = getActiveArmy(save)): number {
  let used = 0;
  for (const sq of preset.squads) {
    for (const p of sq) {
      const u = save.units.find((x) => x.id === p.unitId);
      if (u) used += computeUnitPointCost(u.loadout);
    }
  }
  return used;
}

export function getRemainingArmyPoints(save: CampaignSaveV2): number {
  return getArmyMaxPoints(save.activeArmyIndex ?? 0) - getUsedArmyPoints(save, getActiveArmy(save));
}

export function findPlacementAtCell(
  units: SquadUnitEntry[],
  squadPlacements: PlacedSquadUnit[],
  col: number,
  row: number,
): { placement: PlacedSquadUnit; index: number; unit: SquadUnitEntry } | null {
  for (let i = 0; i < squadPlacements.length; i += 1) {
    const p = squadPlacements[i];
    const unit = units.find((u) => u.id === p.unitId);
    if (!unit) continue;
    const st = computeUnitStats(unit.loadout);
    if (col <= p.col && col >= p.col - (st.caseWidth - 1) && row >= p.row && row < p.row + st.caseHeight) {
      return { placement: p, index: i, unit };
    }
  }
  return null;
}

export function canPlaceInPresetSquad(
  save: CampaignSaveV2,
  preset: ArmyPreset,
  armyIndex: number,
  squadIndex: number,
  unitId: string,
  col: 0 | 1 | 2,
  row: number,
  w?: number,
  h?: number,
): { ok: boolean; reason?: string } {
  if (!isSquadActiveInArmy(armyIndex, squadIndex)) {
    return { ok: false, reason: t('sim.errSquadLocked500') };
  }
  const unit = save.units.find((u) => u.id === unitId);
  if (!unit) return { ok: false, reason: t('sim.errUnitNotFound') };
  if (unit.quantity - countPlacedInPreset(preset, unitId) <= 0) {
    return { ok: false, reason: t('sim.errAllPlaced') };
  }
  const st = computeUnitStats(unit.loadout);
  const fp = getFootprintCells(col, row, w ?? st.caseWidth, h ?? st.caseHeight);
  if (!fp.validBounds) return { ok: false, reason: t('sim.errOutOfBounds') };
  if (fp.cells.some((c) => findPlacementAtCell(save.units, preset.squads[squadIndex], c.col, c.row) !== null)) {
    return { ok: false, reason: t('sim.errCellOccupied') };
  }
  const cost = computeUnitPointCost(unit.loadout);
  const rem = getArmyMaxPoints(armyIndex) - getUsedArmyPoints(save, preset);
  if (cost > rem) return { ok: false, reason: t('sim.errNoPoints', { cost, rem }) };
  return { ok: true };
}

export function placeUnitInSquadCell(
  save: CampaignSaveV2,
  squadIndex: number,
  unitId: string,
  col: 0 | 1 | 2,
  row: number,
): { ok: boolean; reason?: string } {
  const preset = getActiveArmy(save);
  const check = canPlaceInPresetSquad(save, preset, save.activeArmyIndex ?? 0, squadIndex, unitId, col, row);
  if (check.ok) preset.squads[squadIndex].push({ unitId, col, row });
  return check;
}

export function removeUnitAtSquadCell(
  save: CampaignSaveV2,
  squadIndex: number,
  col: number,
  row: number,
): PlacedSquadUnit | null {
  const sq = getActiveArmy(save).squads[squadIndex];
  if (!sq) return null;
  const hit = findPlacementAtCell(save.units, sq, col, row);
  return hit ? sq.splice(hit.index, 1)[0] : null;
}

export function resetActiveArmySquads(save: CampaignSaveV2): void {
  const preset = getActiveArmy(save);
  for (let i = 0; i < SQUAD_COUNT; i += 1) preset.squads[i] = [];
  for (const u of save.units) u.squadIndex = null;
}

export function sanitizeAllArmiesForUnit(save: CampaignSaveV2, unitId: string): void {
  const armies = ensureSaveArmies(save);
  const aIdx = save.activeArmyIndex ?? 0;
  const preset = armies[aIdx];
  const unit = save.units.find((u) => u.id === unitId);
  if (!unit) {
    for (let s = 0; s < SQUAD_COUNT; s += 1) preset.squads[s] = preset.squads[s].filter((p) => p.unitId !== unitId);
    return;
  }
  const st = computeUnitStats(unit.loadout);
  let seen = 0;
  for (let s = 0; s < SQUAD_COUNT; s += 1) {
    const rebuilt: PlacedSquadUnit[] = [];
    for (const p of preset.squads[s]) {
      if (p.unitId !== unitId) { rebuilt.push(p); continue; }
      const fp = getFootprintCells(p.col, p.row, st.caseWidth, st.caseHeight);
      const collides = fp.cells.some((c) => findPlacementAtCell(save.units, rebuilt, c.col, c.row) !== null);
      if (seen < unit.quantity && fp.validBounds && !collides && isSquadActiveInArmy(aIdx, s)) {
        rebuilt.push(p);
        seen += 1;
      }
    }
    preset.squads[s] = rebuilt;
  }
}
