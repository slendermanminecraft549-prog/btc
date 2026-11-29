import { getEquipmentBySwfId } from '../../data/itemsExtra.data';
import type {
  ArmyPreset,
  DecodedArmyPayload,
  SquadSpeed,
  SquadUnitEntry,
  UnitLoadout,
} from '../../shared/types';
import { computeUnitStats, sanitizeLoadout } from '../units/EquipmentStats';
import { computeUnitPointCost, SQUAD_COLS, SQUAD_COUNT, SQUAD_ROWS } from './SquadGridPlacer';

const SPEED_FROM_SWF: SquadSpeed[] = ['HOLD', 'SLOW', 'FAST'];

export function computePresetTotalPoints(preset: ArmyPreset, units: SquadUnitEntry[]): number {
  const byId = new Map(units.map((u) => [u.id, u]));
  let total = 0;
  for (const sq of preset.squads) {
    for (const placed of sq) {
      const u = byId.get(placed.unitId);
      if (u) total += computeUnitPointCost(u.loadout);
    }
  }
  return total;
}

function decodeSwfEquipSlot(rawPart: string): string | null {
  const mParts = rawPart.split('[M]');
  const swfId = Number.parseInt(mParts[1] ?? '-1', 10);
  if (!Number.isFinite(swfId) || swfId < 0) return null;
  return getEquipmentBySwfId(swfId)?.id ?? null;
}

export function decodeSwfArmySegment(raw: string): DecodedArmyPayload | null {
  const parts = raw.split('[A]').filter((x) => x.length > 0);
  if (parts.length < 4 || !raw.includes('[U]')) return null;

  const armyName = parts[0] || 'SWF Army';
  const teamId = Number.parseInt(parts[1] ?? '1', 10);
  const unitCount = Number.parseInt(parts[3] ?? '0', 10);
  if (!Number.isFinite(unitCount) || unitCount < 0 || parts.length < 4 + unitCount + 5) return null;

  const unitsBySwfId = new Map<string, SquadUnitEntry>();
  const units: SquadUnitEntry[] = [];
  for (let i = 0; i < unitCount; i += 1) {
    const uParts = parts[4 + i].split('[U]');
    if (uParts.length < 8) continue;
    const rawUnitId = uParts[0];
    const equipSegs = uParts[7].split('[PE]');
    const rawLoadout: UnitLoadout = {
      creatureId: decodeSwfEquipSlot(equipSegs[0] ?? '') ?? 'crt_human',
      weaponId: decodeSwfEquipSlot(equipSegs[1] ?? ''),
      shieldId: decodeSwfEquipSlot(equipSegs[2] ?? ''),
      armorId: decodeSwfEquipSlot(equipSegs[3] ?? ''),
      specialId: decodeSwfEquipSlot(equipSegs[4] ?? ''),
    };
    const entry: SquadUnitEntry = {
      id: `swf_u_${rawUnitId}`,
      name: (uParts[3] || `Unit ${i + 1}`).slice(0, 28),
      loadout: sanitizeLoadout(rawLoadout),
      quantity: 0,
      squadIndex: null,
      colPreference: 0,
      rowPreference: 0,
    };
    unitsBySwfId.set(rawUnitId, entry);
    units.push(entry);
  }

  const squads: ArmyPreset['squads'] = [[], [], [], [], []];
  const squadSpeeds: SquadSpeed[] = ['HOLD', 'HOLD', 'HOLD', 'HOLD', 'HOLD'];
  for (let sqIdx = 0; sqIdx < SQUAD_COUNT; sqIdx += 1) {
    const sParts = (parts[4 + unitCount + sqIdx] ?? '').split('[S]');
    if (sParts.length < 21) continue;
    squadSpeeds[sqIdx] = SPEED_FROM_SWF[Number.parseInt(sParts[2] ?? '0', 10)] ?? 'HOLD';
    for (let cellIdx = 0; cellIdx < 18; cellIdx += 1) {
      const cellVal = sParts[3 + cellIdx];
      if (!cellVal || cellVal === '-1' || cellVal === '-2') continue;
      const unit = unitsBySwfId.get(cellVal);
      if (!unit) continue;
      const st = computeUnitStats(unit.loadout);
      const swfCol = Math.floor(cellIdx / SQUAD_ROWS);
      const swfRow = cellIdx % SQUAD_ROWS;
      const safeCol = Math.max(0, Math.min(SQUAD_COLS - st.caseWidth, swfCol - (st.caseWidth - 1))) as 0 | 1 | 2;
      const safeRow = Math.max(0, Math.min(SQUAD_ROWS - st.caseHeight, swfRow));
      squads[sqIdx].push({ unitId: unit.id, col: safeCol, row: safeRow });
      unit.quantity += 1;
      if (unit.squadIndex === null) {
        unit.squadIndex = sqIdx;
        unit.colPreference = safeCol;
        unit.rowPreference = safeRow;
      }
    }
  }

  const activeUnits = units.filter((u) => u.quantity > 0);
  if (activeUnits.length === 0) return null;
  const preset: ArmyPreset = { name: armyName.slice(0, 28), squadSpeeds, squads };
  const totalPoints = computePresetTotalPoints(preset, activeUnits);
  const pointCap: 500 | 1000 = teamId === 5 && totalPoints <= 500 ? 500 : 1000;
  return { format: 'swf_army', armyName: preset.name, pointCap, totalPoints, preset, units: activeUnits };
}
