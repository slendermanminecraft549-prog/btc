import { t } from '../../i18n';
import type { CampaignSaveV2, SquadSpeed, SquadUnitEntry, UnitLoadout } from '../../shared/types';
import { computeUnitStats, sanitizeLoadout } from '../units/EquipmentStats';
import {
  consumeLoadoutFromInventory,
  getMaxQuantityForLoadout,
  returnLoadoutToInventory,
} from './InventoryManager';
import {
  ARMY_PRESET_COUNT,
  autoFillUnitIntoSquad,
  computeUnitPointCost,
  ensureSaveArmies,
  getActiveArmy,
  getUsedArmyPoints,
  isArmySlotUnlocked,
  MAX_CASES_PER_SQUAD,
  sanitizeAllArmiesForUnit,
  SQUAD_COLS,
  SQUAD_COUNT,
  SQUAD_ROWS,
} from './SquadGridPlacer';

export { MAX_CASES_PER_SQUAD, SQUAD_COLS, SQUAD_COUNT, SQUAD_ROWS };

const SPEED_CYCLE: SquadSpeed[] = ['HOLD', 'SLOW', 'FAST'];
const MAX_CRAFT_STACK = 54;

export function computeArmyTotalValue(units: SquadUnitEntry[], save?: CampaignSaveV2): number {
  if (save?.armies) return getUsedArmyPoints(save);
  return units.reduce(
    (sum, u) => (u.squadIndex !== null ? sum + u.quantity * computeUnitPointCost(u.loadout) : sum),
    0,
  );
}

export function getSquadUsedCases(
  units: SquadUnitEntry[],
  squadIndex: number,
  excludeUnitId?: string,
  save?: CampaignSaveV2,
): number {
  if (save?.armies) {
    const preset = getActiveArmy(save);
    let used = 0;
    for (const p of preset.squads[squadIndex] ?? []) {
      if (p.unitId === excludeUnitId) continue;
      const u = units.find((x) => x.id === p.unitId);
      if (!u) continue;
      const st = computeUnitStats(u.loadout);
      used += st.caseWidth * st.caseHeight;
    }
    return used;
  }
  let used = 0;
  for (const u of units) {
    if (u.squadIndex !== squadIndex || u.id === excludeUnitId) continue;
    const st = computeUnitStats(u.loadout);
    used += u.quantity * st.caseWidth * st.caseHeight;
  }
  return used;
}

export function getMaxAllowedQuantity(
  save: CampaignSaveV2,
  loadout: UnitLoadout,
  squadIndex: number | null,
  editingUnitId?: string,
): number {
  const existing = editingUnitId ? save.units.find((u) => u.id === editingUnitId) : undefined;
  const invLimit = getMaxQuantityForLoadout(
    save.inventory,
    loadout,
    existing?.loadout,
    existing?.quantity ?? 0,
  );

  if (squadIndex === null) {
    return Math.max(0, Math.min(invLimit, MAX_CRAFT_STACK));
  }

  const stats = computeUnitStats(loadout);
  const casesPerUnit = stats.caseWidth * stats.caseHeight;
  const used = getSquadUsedCases(save.units, squadIndex, editingUnitId, save);
  const freeCases = Math.max(0, MAX_CASES_PER_SQUAD - used);
  const squadLimit = Math.floor(freeCases / casesPerUnit);
  return Math.max(0, Math.min(invLimit, squadLimit));
}

export function cycleSquadSpeed(save: CampaignSaveV2, squadIndex: number): SquadSpeed {
  const preset = getActiveArmy(save);
  const cur = preset.squadSpeeds[squadIndex] ?? save.squadSpeeds[squadIndex] ?? 'SLOW';
  const next = SPEED_CYCLE[(SPEED_CYCLE.indexOf(cur) + 1) % SPEED_CYCLE.length];
  preset.squadSpeeds[squadIndex] = next;
  save.squadSpeeds[squadIndex] = next;
  return next;
}

export function saveUnitInArmy(
  save: CampaignSaveV2,
  draft: {
    id?: string;
    name: string;
    loadout: UnitLoadout;
    quantity: number;
    squadIndex: number | null;
    rowPreference?: number;
  },
): { ok: boolean; reason?: string; unitId?: string } {
  ensureSaveArmies(save);
  const cleanLoadout = sanitizeLoadout(draft.loadout);
  const maxQty = getMaxAllowedQuantity(save, cleanLoadout, draft.squadIndex, draft.id);
  if (draft.quantity < 1) {
    return { ok: false, reason: t('sim.errMinQty') };
  }
  if (draft.quantity > maxQty) {
    return { ok: false, reason: t('sim.errMaxQty', { max: maxQty }) };
  }

  const existingIdx = draft.id ? save.units.findIndex((u) => u.id === draft.id) : -1;
  const existing = existingIdx >= 0 ? save.units[existingIdx] : undefined;

  if (existing) {
    returnLoadoutToInventory(save.inventory, existing.loadout, existing.quantity);
  }

  const consumed = consumeLoadoutFromInventory(save.inventory, cleanLoadout, draft.quantity);
  if (!consumed) {
    if (existing) {
      consumeLoadoutFromInventory(save.inventory, existing.loadout, existing.quantity);
    }
    return { ok: false, reason: t('sim.errNoInv') };
  }

  const entry: SquadUnitEntry = {
    id: existing?.id ?? `unit_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
    name: draft.name.trim() || 'Lính Đế Quốc',
    loadout: cleanLoadout,
    quantity: draft.quantity,
    squadIndex: draft.squadIndex,
    rowPreference: draft.rowPreference ?? existing?.rowPreference ?? 0,
  };

  if (existingIdx >= 0) {
    save.units[existingIdx] = entry;
    sanitizeAllArmiesForUnit(save, entry.id);
  } else {
    save.units.push(entry);
    if (draft.squadIndex !== null && draft.squadIndex >= 0 && draft.squadIndex < SQUAD_COUNT) {
      autoFillUnitIntoSquad(save, getActiveArmy(save), entry, draft.squadIndex, entry.quantity);
    }
  }
  return { ok: true, unitId: entry.id };
}

export function removeUnitFromArmy(save: CampaignSaveV2, unitId: string): boolean {
  const idx = save.units.findIndex((u) => u.id === unitId);
  if (idx < 0) return false;
  const [removed] = save.units.splice(idx, 1);
  getActiveArmy(save).units = save.units;
  sanitizeAllArmiesForUnit(save, unitId);
  returnLoadoutToInventory(save.inventory, removed.loadout, removed.quantity);
  return true;
}

export function removeAllUnitsFromArmy(save: CampaignSaveV2): number {
  const count = save.units.length;
  if (count === 0) return 0;
  const preset = getActiveArmy(save);
  for (const u of save.units) {
    returnLoadoutToInventory(save.inventory, u.loadout, u.quantity);
  }
  save.units = [];
  preset.units = save.units;
  for (let s = 0; s < SQUAD_COUNT; s += 1) preset.squads[s] = [];
  return count;
}

export function switchArmyPreset(save: CampaignSaveV2, armyIndex: number): void {
  if (armyIndex < 0 || armyIndex >= ARMY_PRESET_COUNT) return;
  const armies = ensureSaveArmies(save);
  if (!isArmySlotUnlocked(save, armyIndex)) return;
  const oldIndex = save.activeArmyIndex ?? 0;
  if (oldIndex === armyIndex) return;

  const oldPreset = armies[oldIndex];
  for (const u of save.units) returnLoadoutToInventory(save.inventory, u.loadout, u.quantity);
  oldPreset.units = [...save.units];

  save.activeArmyIndex = armyIndex;
  const nextPreset = armies[armyIndex];
  const nextUnits: SquadUnitEntry[] = [];
  for (const u of nextPreset.units ?? []) {
    const qty = Math.min(u.quantity, getMaxQuantityForLoadout(save.inventory, u.loadout));
    if (qty > 0 && consumeLoadoutFromInventory(save.inventory, u.loadout, qty)) {
      nextUnits.push({ ...u, quantity: qty });
    }
  }
  save.units = nextUnits;
  nextPreset.units = save.units;
  save.squadSpeeds = [...nextPreset.squadSpeeds];
  const validIds = new Set(nextUnits.map((u) => u.id));
  for (let s = 0; s < SQUAD_COUNT; s += 1) {
    nextPreset.squads[s] = nextPreset.squads[s].filter((p) => validIds.has(p.unitId));
  }
  for (const u of nextUnits) sanitizeAllArmiesForUnit(save, u.id);
}

export function moveUnitToSquad(
  save: CampaignSaveV2,
  unitId: string,
  targetSquadIndex: number | null,
  colPreference?: 0 | 1 | 2,
): { ok: boolean; reason?: string } {
  ensureSaveArmies(save);
  const unit = save.units.find((u) => u.id === unitId);
  if (!unit) return { ok: false, reason: t('sim.errUnitNotFound') };
  const preset = getActiveArmy(save);
  for (let s = 0; s < SQUAD_COUNT; s += 1) {
    preset.squads[s] = preset.squads[s].filter((p) => p.unitId !== unitId);
  }
  if (targetSquadIndex === null) {
    unit.squadIndex = null;
    return { ok: true };
  }
  if (targetSquadIndex < 0 || targetSquadIndex >= SQUAD_COUNT) {
    return { ok: false, reason: t('sim.errInvalidSquad') };
  }
  const placed = autoFillUnitIntoSquad(save, preset, unit, targetSquadIndex, unit.quantity, colPreference);
  if (placed === 0) {
    return { ok: false, reason: t('sim.errNoSlotInSquad', { sq: targetSquadIndex + 1 }) };
  }
  unit.squadIndex = targetSquadIndex;
  if (colPreference !== undefined) unit.colPreference = colPreference;
  return { ok: true };
}
