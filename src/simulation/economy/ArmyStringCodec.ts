import { getEquipment } from '../../data/itemsExtra.data';
import type {
  ArmyPreset,
  DecodedArmyPayload,
  SquadSpeed,
  SquadUnitEntry,
} from '../../shared/types';
import { computeUnitStats, sanitizeLoadout } from '../units/EquipmentStats';
import { SQUAD_COLS, SQUAD_COUNT, SQUAD_ROWS } from './SquadGridPlacer';
import {
  computePresetTotalPoints,
  decodeSwfArmySegment,
} from './SwfArmyStringDecoder';

export { computePresetTotalPoints, decodeSwfArmySegment };

const BC2_PREFIX = 'BC2:';

interface CompactPayloadV2 {
  v: 2;
  n: string;
  o?: string;
  c: 500 | 1000;
  s: SquadSpeed[];
  u: Array<{
    n: string;
    g: [string, string | null, string | null, string | null, string | null];
    p: Array<[number, number, number]>;
  }>;
}

function toUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function fromUtf8Base64(b64: string): string {
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeArmyString(
  preset: ArmyPreset,
  units: SquadUnitEntry[],
  pointCap: 500 | 1000,
  ownerName = 'Player',
): string {
  const byId = new Map(units.map((u) => [u.id, u]));
  const placementsByUnit = new Map<string, Array<[number, number, number]>>();
  for (let sqIdx = 0; sqIdx < SQUAD_COUNT; sqIdx += 1) {
    for (const p of preset.squads[sqIdx] ?? []) {
      const list = placementsByUnit.get(p.unitId) ?? [];
      list.push([sqIdx, p.col, p.row]);
      placementsByUnit.set(p.unitId, list);
    }
  }

  const packedUnits: CompactPayloadV2['u'] = [];
  for (const [uid, placements] of placementsByUnit.entries()) {
    const unit = byId.get(uid);
    if (!unit || placements.length === 0) continue;
    const lo = unit.loadout;
    packedUnits.push({
      n: unit.name.slice(0, 28),
      g: [lo.creatureId, lo.weaponId, lo.shieldId, lo.armorId, lo.specialId],
      p: placements,
    });
  }

  const payload: CompactPayloadV2 = {
    v: 2,
    n: preset.name.slice(0, 28),
    o: ownerName.slice(0, 24),
    c: pointCap,
    s: preset.squadSpeeds.slice(0, SQUAD_COUNT),
    u: packedUnits,
  };
  return BC2_PREFIX + toUtf8Base64(JSON.stringify(payload));
}

function decodeBc2String(raw: string): DecodedArmyPayload | null {
  try {
    const parsed = JSON.parse(fromUtf8Base64(raw.slice(BC2_PREFIX.length))) as CompactPayloadV2;
    if (!parsed || parsed.v !== 2 || !Array.isArray(parsed.u)) return null;
    const squads: ArmyPreset['squads'] = [[], [], [], [], []];
    const units: SquadUnitEntry[] = [];

    parsed.u.forEach((entry, idx) => {
      const [cid, wid, shid, aid, spid] = entry.g;
      const sanitized = sanitizeLoadout({
        creatureId: getEquipment(cid) ? cid : 'crt_human',
        weaponId: wid && getEquipment(wid) ? wid : null,
        shieldId: shid && getEquipment(shid) ? shid : null,
        armorId: aid && getEquipment(aid) ? aid : null,
        specialId: spid && getEquipment(spid) ? spid : null,
      });
      const uid = `str_u${idx}`;
      const st = computeUnitStats(sanitized);
      const placed: Array<[number, number, number]> = [];
      for (const [sq, col, row] of entry.p ?? []) {
        if (sq < 0 || sq >= SQUAD_COUNT) continue;
        const safeCol = Math.max(0, Math.min(SQUAD_COLS - st.caseWidth, col)) as 0 | 1 | 2;
        const safeRow = Math.max(0, Math.min(SQUAD_ROWS - st.caseHeight, row));
        squads[sq].push({ unitId: uid, col: safeCol, row: safeRow });
        placed.push([sq, safeCol, safeRow]);
      }
      if (placed.length > 0) {
        units.push({
          id: uid,
          name: String(entry.n || `Unit ${idx + 1}`).slice(0, 28),
          loadout: sanitized,
          quantity: placed.length,
          squadIndex: placed[0][0],
          colPreference: placed[0][1] as 0 | 1 | 2,
          rowPreference: placed[0][2],
        });
      }
    });

    const speeds: SquadSpeed[] = Array.from({ length: SQUAD_COUNT }, (_, i) => parsed.s?.[i] ?? 'HOLD');
    const preset: ArmyPreset = { name: String(parsed.n || 'Imported Army'), squadSpeeds: speeds, squads };
    const totalPoints = computePresetTotalPoints(preset, units);
    const pointCap: 500 | 1000 = parsed.c === 500 && totalPoints <= 500 ? 500 : 1000;
    return {
      format: 'bc2',
      armyName: preset.name,
      ownerName: parsed.o,
      pointCap,
      totalPoints,
      preset,
      units,
    };
  } catch {
    return null;
  }
}

export function decodeArmyString(input: string): DecodedArmyPayload | null {
  const raw = input.trim();
  if (!raw) return null;
  if (raw.startsWith(BC2_PREFIX)) return decodeBc2String(raw);
  if (raw.includes('*') && raw.includes('[A]')) {
    const blocks = raw.split('*').filter((seg) => seg.includes('[A]') && seg.includes('[U]') && seg.includes('[S]'));
    const armies = blocks
      .map((blk, slotIndex) => ({ decoded: decodeSwfArmySegment(blk), slotIndex }))
      .filter((x): x is { decoded: DecodedArmyPayload; slotIndex: number } => x.decoded !== null);
    if (armies.length === 0) return null;
    const first = armies[0].decoded;
    return {
      format: 'swf_progress',
      armyName: first.armyName,
      pointCap: first.pointCap,
      totalPoints: first.totalPoints,
      preset: first.preset,
      units: first.units,
      allArmies: armies.map((a) => ({
        slotIndex: a.slotIndex,
        preset: a.decoded.preset,
        units: a.decoded.units,
        totalPoints: a.decoded.totalPoints,
      })),
    };
  }
  return decodeSwfArmySegment(raw);
}
