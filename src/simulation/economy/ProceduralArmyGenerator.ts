import { ALL_EQUIPMENT } from '../../data/itemsExtra.data';
import type { SurvivalArmyTemplate, SurvivalArmyUnit, SurvivalPlacement } from '../../data/survival.data';
import type { ArmyPreset, OpponentArmySpec, SquadUnitEntry, UnitLoadout } from '../../shared/types';
import { computeUnitStats, sanitizeLoadout } from '../units/EquipmentStats';
import {
  ARCHETYPES,
  PROCEDURAL_COMMANDERS,
  RARITY_RANK,
  type ArchetypeDef,
  type UnitRole,
} from './ArmyArchetypes';
import { computePresetTotalPoints } from './ArmyStringCodec';
import { createCampaignEnemyFlag } from './FlagManager';
import { getFootprintCells, SQUAD_COUNT, SQUAD_ROWS } from './SquadGridPlacer';

const pickOne = <T>(arr: readonly T[], rng: () => number): T | undefined =>
  arr.length > 0 ? arr[Math.floor(rng() * arr.length) % arr.length] : undefined;

function maxRarityForTier(tier: number): number {
  if (tier <= 3) return 1;
  if (tier <= 7) return 2;
  if (tier <= 12) return 3;
  return 4;
}

function buildRoleLoadout(
  arch: ArchetypeDef,
  role: UnitRole,
  tier: number,
  rng: () => number,
): UnitLoadout {
  const maxRar = maxRarityForTier(tier);
  const allowMythic = tier >= 12 && (arch.id === 'mythic_elite' || rng() < 0.18);
  const eligible = ALL_EQUIPMENT.filter(
    (e) => RARITY_RANK[e.rarity] <= maxRar && (allowMythic || !e.isMythic),
  );

  let creatures = eligible.filter(
    (e) => e.slot === 'creature' && e.race && arch.races.includes(e.race),
  );
  if (role === 'artillery') {
    const art = eligible.filter((e) => e.slot === 'creature' && e.weaponKind === 'artillery');
    if (art.length > 0 && rng() < 0.7) creatures = art;
  } else {
    const nonArt = creatures.filter((e) => e.weaponKind !== 'artillery');
    if (nonArt.length > 0) creatures = nonArt;
  }
  if (creatures.length === 0) {
    creatures = eligible.filter((e) => e.slot === 'creature' && e.weaponKind !== 'artillery');
  }
  const crt = pickOne(creatures, rng) ?? ALL_EQUIPMENT.find((e) => e.id === 'crt_human')!;

  const kinds = role === 'front'
    ? arch.frontWeapons
    : role === 'artillery'
      ? (['artillery', 'musket'] as const)
      : role === 'caster'
        ? (['staff', 'flag'] as const)
        : arch.backWeapons;

  const weapons = eligible.filter(
    (e) => e.slot === 'weapon' && e.weaponKind && (kinds as readonly string[]).includes(e.weaponKind),
  );
  const wpn = pickOne(weapons, rng) ?? pickOne(eligible.filter((e) => e.slot === 'weapon'), rng);
  const armors = eligible.filter((e) => e.slot === 'armor');
  const arm = rng() < Math.min(0.85, 0.25 + tier * 0.04) ? pickOne(armors, rng) : undefined;
  const shields = eligible.filter((e) => e.slot === 'shield');
  const shd = role === 'front' && arch.useShield && rng() < 0.7 ? pickOne(shields, rng) : undefined;

  let specials = eligible.filter((e) => e.slot === 'special');
  if (role === 'front' && arch.preferMount) {
    const mounts = specials.filter((e) => e.mountVisual);
    if (mounts.length > 0 && rng() < 0.75) specials = mounts;
  } else if (!arch.preferMount) {
    const nonMounts = specials.filter((e) => !e.mountVisual);
    if (nonMounts.length > 0) specials = nonMounts;
  }
  const spc = rng() < Math.min(0.7, 0.15 + tier * 0.03) ? pickOne(specials, rng) : undefined;

  return sanitizeLoadout({
    creatureId: crt.id,
    weaponId: wpn?.id ?? null,
    shieldId: shd?.id ?? null,
    armorId: arm?.id ?? null,
    specialId: spc?.id ?? null,
  });
}

function buildRoleUnit(
  arch: ArchetypeDef,
  role: UnitRole,
  tier: number,
  rng: () => number,
): SurvivalArmyUnit {
  const loadout = buildRoleLoadout(arch, role, tier, rng);
  const crt = ALL_EQUIPMENT.find((e) => e.id === loadout.creatureId);
  return { name: crt?.name ?? role, loadout };
}

function placeArmyGrid(
  units: SurvivalArmyUnit[],
  roles: UnitRole[],
  activeSquads: readonly number[],
  pointBudget: number,
  rng: () => number,
): { placements: SurvivalPlacement[]; counts: number[]; totalPoints: number } {
  const occupied = Array.from({ length: SQUAD_COUNT }, () => new Set<string>());
  const placements: SurvivalPlacement[] = [];
  const counts = units.map(() => 0);
  const stats = units.map((u) => computeUnitStats(u.loadout));
  let usedPoints = 0;

  const tryPlace = (uIdx: number, sq: number, colOrder: number[]): boolean => {
    const st = stats[uIdx];
    if (usedPoints + st.pointValue > pointBudget) return false;
    const rowStart = Math.floor(rng() * SQUAD_ROWS);
    for (const col of colOrder) {
      for (let rOff = 0; rOff < SQUAD_ROWS; rOff += 1) {
        const row = (rowStart + rOff) % SQUAD_ROWS;
        const fp = getFootprintCells(col, row, st.caseWidth, st.caseHeight);
        if (!fp.validBounds) continue;
        if (fp.cells.some((c) => occupied[sq].has(`${c.col},${c.row}`))) continue;
        fp.cells.forEach((c) => occupied[sq].add(`${c.col},${c.row}`));
        placements.push({ unitIdx: uIdx, squadIndex: sq, col: col as 0 | 1 | 2, row });
        counts[uIdx] += 1;
        usedPoints += st.pointValue;
        return true;
      }
    }
    return false;
  };

  const maxPasses = pointBudget > 1000 ? 110 : 36;
  for (let pass = 0; pass < maxPasses; pass += 1) {
    const sq = activeSquads[pass % activeSquads.length];
    const uIdx = pass % units.length;
    const cols = roles[uIdx] === 'front' ? [2, 1, 0] : [0, 1, 2];
    tryPlace(uIdx, sq, cols);
    if (usedPoints >= pointBudget * 0.92) break;
  }

  return { placements, counts, totalPoints: usedPoints };
}

function createTemplateCore(
  tier: number,
  activeSquads: readonly number[],
  pointBudget: number,
  rng: () => number,
) {
  const pool = tier >= 10 ? ARCHETYPES : ARCHETYPES.filter((a) => a.id !== 'mythic_elite');
  const arch = pickOne(pool, rng) ?? ARCHETYPES[0];
  const roles: UnitRole[] = ['front', 'front', arch.id === 'arcane_coven' ? 'caster' : 'ranged'];
  if (arch.allowArtillery && tier >= 5 && rng() < 0.55) roles.push('artillery');
  else if (rng() < 0.5) roles.push(arch.id === 'cavalry_charge' ? 'front' : 'caster');

  const units = roles.map((r) => buildRoleUnit(arch, r, tier, rng));
  const { placements, counts } = placeArmyGrid(units, roles, activeSquads, pointBudget, rng);
  const name = pickOne(arch.names, rng) ?? 'Procedural Legion';
  return { arch, units, placements, counts, name };
}

export function generateProceduralSurvivalArmy(
  wave: number,
  rng: () => number = Math.random,
): SurvivalArmyTemplate {
  const budget = Math.min(1800, 140 + wave * 48);
  const tier = Math.min(20, Math.max(1, wave));
  const core = createTemplateCore(tier, [0, 1, 2, 3, 4], budget, rng);
  return {
    name: core.name,
    squadSpeeds: [...core.arch.speeds],
    units: core.units,
    placements: core.placements,
  };
}

export function generateProceduralOpponent(
  targetRank: number,
  pointCap: number,
  rng: () => number = Math.random,
  exactBudget = false,
): OpponentArmySpec {
  const rank = Math.max(1, Math.min(20, Math.round(targetRank)));
  const activeSquads = pointCap <= 500 ? [2, 3] : [0, 1, 2, 3, 4];
  const minBudget = Math.min(pointCap, 220);
  const budget = exactBudget
    ? pointCap
    : Math.min(pointCap, Math.max(minBudget, Math.round(pointCap * (0.45 + rank * 0.03))));
  const core = createTemplateCore(rank, activeSquads, budget, rng);

  const squads: ArmyPreset['squads'] = [[], [], [], [], []];
  for (const p of core.placements) {
    squads[p.squadIndex].push({ unitId: `proc_u${p.unitIdx}`, col: p.col, row: p.row });
  }
  const units: SquadUnitEntry[] = [];
  core.units.forEach((u, idx) => {
    if (core.counts[idx] <= 0) return;
    const first = core.placements.find((p) => p.unitIdx === idx);
    units.push({
      id: `proc_u${idx}`,
      name: u.name,
      loadout: u.loadout,
      quantity: core.counts[idx],
      squadIndex: first?.squadIndex ?? activeSquads[0],
      colPreference: first?.col ?? 0,
      rowPreference: first?.row ?? 0,
    });
  });

  const seed = Math.floor(rng() * 100000);
  const preset: ArmyPreset = { name: core.name, squadSpeeds: [...core.arch.speeds], squads };
  return {
    id: `proc_r${rank}_${pointCap}_${seed}`,
    name: core.name,
    ownerName: PROCEDURAL_COMMANDERS[(seed + rank) % PROCEDURAL_COMMANDERS.length],
    rank,
    rankCount: (seed % 9) - 4,
    pointCap,
    totalPoints: computePresetTotalPoints(preset, units),
    wins: rank * 5 + (seed % 7),
    losses: Math.max(1, rank * 2 + (seed % 4)),
    draws: seed % 3,
    flag: createCampaignEnemyFlag(seed + rank * 3),
    preset,
    units,
    source: 'procedural',
  };
}
