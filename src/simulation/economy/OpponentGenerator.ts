import {
  CURATED_ARMY_TEMPLATES,
  instantiateCuratedTemplate,
} from '../../data/swfSampleArmies.data';
import { pickSurvivalWaveArmy, type SurvivalArmyTemplate } from '../../data/survival.data';
import { generateProceduralOpponent } from './ProceduralArmyGenerator';
import type { PlayerFlagConfig } from '../../shared/flagTypes';
import type {
  ArmyPreset,
  DecodedArmyPayload,
  OpponentArmySpec,
  SquadUnitEntry,
} from '../../shared/types';
import { computeUnitStats } from '../units/EquipmentStats';
import { createCampaignEnemyFlag } from './FlagManager';
import {
  computePresetTotalPoints,
  decodeArmyString,
} from './ArmyStringCodec';
import { computeUnitPointCost, SQUAD_COLS, SQUAD_COUNT, SQUAD_ROWS } from './SquadGridPlacer';

const AI_COMMANDER_NAMES = [
  'Alden', 'Brakkar', 'Cedric', 'Darian', 'Elowen', 'Fenris', 'Garrick', 'Helena', 'Ivor', 'Jora',
  'Kael', 'Lyra', 'Mordecai', 'Nyx', 'Orin', 'Pyra', 'Ronan', 'Soren', 'Thane', 'Valkor',
] as const;

const AI_ARMY_NAMES = [
  'Crimson Vanguard', 'Iron Legion', 'Shadow Cohort', 'Ashen Guard', 'Storm Pact',
  'Runeblade Host', 'Frostwall Watch', 'Sunken Ward', 'Amber Crown', 'Dread Phalanx',
] as const;

function resolveArmyTitle(rawName: string | undefined, seed: number): string {
  const clean = (rawName ?? '').trim();
  if (!clean || /^enter army name$/i.test(clean)) {
    return AI_ARMY_NAMES[seed % AI_ARMY_NAMES.length];
  }
  return clean;
}

export function opponentFromDecoded(
  payload: DecodedArmyPayload,
  opts: {
    id: string;
    ownerName?: string;
    rank?: number;
    flag?: PlayerFlagConfig;
    source: OpponentArmySpec['source'];
    forcedCap?: 500 | 1000;
  },
): OpponentArmySpec {
  const rank = Math.max(1, Math.min(20, opts.rank ?? payload.rank ?? 1));
  const seed = hashSeed(opts.id + payload.armyName);
  const wins = rank * 4 + (seed % 9);
  const losses = Math.max(1, Math.floor(rank * 1.8) + (seed % 5));
  return {
    id: opts.id,
    name: payload.armyName,
    ownerName: opts.ownerName ?? payload.ownerName ?? AI_COMMANDER_NAMES[seed % AI_COMMANDER_NAMES.length],
    rank,
    rankCount: (seed % 11) - 5,
    pointCap: opts.forcedCap ?? payload.pointCap,
    totalPoints: payload.totalPoints,
    wins,
    losses,
    draws: seed % 3,
    flag: opts.flag ?? createCampaignEnemyFlag(seed + rank),
    preset: payload.preset,
    units: payload.units,
    source: opts.source,
  };
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function buildFromSurvivalTemplate(
  tmpl: SurvivalArmyTemplate,
  targetRank: number,
  pointCap: 500 | 1000,
  seed: number,
): OpponentArmySpec {
  const squads: ArmyPreset['squads'] = [[], [], [], [], []];
  const counts = tmpl.units.map(() => 0);
  const occupied = Array.from({ length: SQUAD_COUNT }, () => new Set<string>());
  let usedPoints = 0;

  for (const p of tmpl.placements) {
    const u = tmpl.units[p.unitIdx];
    if (!u) continue;
    const cost = computeUnitPointCost(u.loadout);
    if (usedPoints + cost > pointCap) continue;

    const sqIdx = pointCap === 500 ? (p.squadIndex % 2 === 0 ? 2 : 3) : p.squadIndex;
    const st = computeUnitStats(u.loadout);
    const col = Math.max(0, Math.min(SQUAD_COLS - st.caseWidth, p.col)) as 0 | 1 | 2;
    const row = Math.max(0, Math.min(SQUAD_ROWS - st.caseHeight, p.row));
    const cells: string[] = [];
    let blocked = false;
    for (let dx = 0; dx < st.caseWidth; dx += 1) {
      for (let dy = 0; dy < st.caseHeight; dy += 1) {
        const key = `${col + dx},${row + dy}`;
        if (occupied[sqIdx].has(key)) blocked = true;
        cells.push(key);
      }
    }
    if (blocked) continue;
    cells.forEach((k) => occupied[sqIdx].add(k));
    squads[sqIdx].push({ unitId: `opp_u${p.unitIdx}`, col, row });
    counts[p.unitIdx] += 1;
    usedPoints += cost;
  }

  const units: SquadUnitEntry[] = [];
  tmpl.units.forEach((u, idx) => {
    if (counts[idx] <= 0) return;
    const firstPl = squads.flatMap((s, si) => s.map((x) => ({ ...x, si }))).find((x) => x.unitId === `opp_u${idx}`);
    units.push({
      id: `opp_u${idx}`,
      name: u.name,
      loadout: { ...u.loadout },
      quantity: counts[idx],
      squadIndex: firstPl?.si ?? 0,
      colPreference: firstPl?.col ?? 0,
      rowPreference: firstPl?.row ?? 0,
    });
  });

  const armyName = resolveArmyTitle(tmpl.name, seed + targetRank);
  const preset: ArmyPreset = {
    name: armyName,
    squadSpeeds: [...tmpl.squadSpeeds],
    squads,
  };
  const ownerName = AI_COMMANDER_NAMES[(seed + targetRank) % AI_COMMANDER_NAMES.length];
  return {
    id: `opp_r${targetRank}_${pointCap}_${seed % 9999}`,
    name: armyName,
    ownerName,
    rank: targetRank,
    rankCount: ((seed % 9) - 4),
    pointCap,
    totalPoints: computePresetTotalPoints(preset, units),
    wins: targetRank * 5 + (seed % 7),
    losses: Math.max(1, targetRank * 2 + (seed % 4)),
    draws: seed % 3,
    flag: createCampaignEnemyFlag(seed + targetRank * 3),
    preset,
    units,
    source: 'procedural',
  };
}

export function pickPvpOpponent(
  targetRank: number,
  pointCap: 500 | 1000,
  rng: () => number = Math.random,
): OpponentArmySpec {
  const rank = Math.max(1, Math.min(20, Math.round(targetRank)));
  const roll = rng();
  if (roll < 0.72) {
    const proc = generateProceduralOpponent(rank, pointCap, rng);
    if (proc.units.length > 0) return proc;
  }

  const candidates = CURATED_ARMY_TEMPLATES.filter(
    (c) => c.pointCap === pointCap && rank >= c.minRank && rank <= c.maxRank,
  );
  const useCurated = candidates.length > 0 && rng() < 0.45;
  if (useCurated) {
    const picked = candidates[Math.floor(rng() * candidates.length) % candidates.length];
    const { preset, units } = instantiateCuratedTemplate(picked);
    const seed = Math.floor(rng() * 100000);
    return {
      id: `${picked.id}_r${rank}_${seed % 999}`,
      name: picked.name,
      ownerName: picked.ownerName,
      rank,
      rankCount: (seed % 9) - 4,
      pointCap,
      totalPoints: computePresetTotalPoints(preset, units),
      wins: rank * 6 + (seed % 8),
      losses: Math.max(1, rank * 2 + (seed % 5)),
      draws: seed % 2,
      flag: { ...picked.flag },
      preset,
      units,
      source: 'sample',
    };
  }

  // Pick from SWF's 69 Survival army compositions matched to rank tier 1..20
  const waveNum = Math.max(1, Math.min(20, rank));
  const { army } = pickSurvivalWaveArmy(waveNum, rng);
  const built = buildFromSurvivalTemplate(army, rank, pointCap, Math.floor(rng() * 100000));
  if (built.units.length > 0) return built;

  const fallback = CURATED_ARMY_TEMPLATES.find((c) => c.pointCap === pointCap) ?? CURATED_ARMY_TEMPLATES[0];
  const { preset, units } = instantiateCuratedTemplate(fallback);
  return {
    id: `${fallback.id}_fb`, name: fallback.name, ownerName: fallback.ownerName,
    rank, rankCount: 0, pointCap, totalPoints: computePresetTotalPoints(preset, units),
    wins: rank * 3, losses: rank, draws: 0, flag: { ...fallback.flag },
    preset, units, source: 'sample',
  };
}

export function buildOpponentFromRawString(
  rawString: string,
  slotIndex = 0,
): OpponentArmySpec | null {
  const decoded = decodeArmyString(rawString);
  if (!decoded) return null;
  if (decoded.allArmies && decoded.allArmies[slotIndex]) {
    const picked = decoded.allArmies[slotIndex];
    return {
      id: `str_slot_${slotIndex}`,
      name: picked.preset.name,
      ownerName: decoded.ownerName ?? 'Challenger',
      rank: 1,
      rankCount: 0,
      pointCap: picked.totalPoints <= 500 ? 500 : 1000,
      totalPoints: picked.totalPoints,
      wins: 0,
      losses: 0,
      draws: 0,
      flag: createCampaignEnemyFlag(slotIndex + 17),
      preset: picked.preset,
      units: picked.units,
      source: 'string',
    };
  }
  return opponentFromDecoded(decoded, {
    id: `str_${Date.now()}`,
    ownerName: decoded.ownerName ?? 'String Challenger',
    source: 'string',
  });
}
