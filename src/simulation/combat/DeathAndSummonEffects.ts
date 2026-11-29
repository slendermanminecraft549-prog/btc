import type { BattleEventBus } from '../../shared/events';
import type { Team, UnitLoadout } from '../../shared/types';
import type { BattleGrid } from '../squads/BattleGrid';
import type { BattleArmySim, BattleSquadSim } from '../squads/BattleSquadSim';
import { findNearestFreeCell, findSummonSquadAndCell } from '../squads/SummonPlacer';
import { actorMatchesRace, computeUnitStats } from '../units/EquipmentStats';
import { GridActor } from '../units/GridActor';
import { resolveMultiTypeDamage } from './DamageFormula';
import { getDeathExplodeVfxId } from './VfxEventMapper';

export interface PendingRaiseEntry {
  team: Team;
  squadIndex: number;
  col: number;
  row: number;
  turnsLeft: number;
  kind: 'undead' | 'demon_warrior' | 'immortal_warrior';
}

// Exact SWF BC_Actor::transformDemonWarrior loadout (battle_disasm.txt lines 2356..2397)
export const DEMON_WARRIOR_LOADOUT: UnitLoadout = {
  creatureId: 'crt_demon',
  weaponId: 'wpn_pyroblade',
  shieldId: 'shd_baxshield',
  armorId: 'arm_corruptedmail',
  specialId: 'spc_cultisthandrelic',
};

const UNDEAD_LOADOUT: UnitLoadout = {
  creatureId: 'crt_undead',
  weaponId: null,
  shieldId: null,
  armorId: null,
  specialId: null,
};

const IMMORTAL_LOADOUT: UnitLoadout = {
  creatureId: 'crt_human',
  weaponId: null,
  shieldId: null,
  armorId: 'arm_immortalarmor',
  specialId: null,
};

let summonSeq = 0;

export function transformActorToDemonWarrior(actor: GridActor, events: BattleEventBus): void {
  if (!actor.alive) return;
  actor.loadout = { ...DEMON_WARRIOR_LOADOUT };
  actor.stats = computeUnitStats(actor.loadout);
  actor.maxDef = actor.stats.maxDef;
  actor.def = actor.maxDef;
  actor.larvaTurns = 0;
  actor.maxChargeTurns = 1;
  actor.chargeTurns = 0;
  events.emit({ type: 'vfx_play', vfxId: 'FX_DARKBALL_EXPLODE', x: actor.x, y: actor.y, team: actor.team });
  events.emit({
    type: 'spell_cast',
    casterId: actor.id,
    team: actor.team,
    label: 'Chiến Binh Quỷ!',
    damageType: 'dark',
    x: actor.x,
    y: actor.y,
  });
}

export function spawnRaisedWarrior(params: {
  kind: PendingRaiseEntry['kind'];
  team: Team;
  squadIndex: number;
  nearCol: number;
  nearRow: number;
  actors: GridActor[];
  grid: BattleGrid;
  army1?: BattleArmySim;
  army2?: BattleArmySim;
  events: BattleEventBus;
}): void {
  const { kind, team, squadIndex, nearCol, nearRow, actors, grid, army1, army2, events } = params;
  let totalCount = 1;
  if (kind === 'undead') {
    for (const a of actors) {
      if (a.alive && a.team === team && a.stats.auras.some((au) => au.extraRaiseUndead)) {
        totalCount += 1;
      }
    }
  }

  const loadout =
    kind === 'demon_warrior'
      ? DEMON_WARRIOR_LOADOUT
      : kind === 'immortal_warrior'
        ? IMMORTAL_LOADOUT
        : UNDEAD_LOADOUT;

  const myArmy = team === 'player' ? army1 : army2;
  const enemyArmy = team === 'player' ? army2 : army1;

  for (let i = 0; i < totalCount; i += 1) {
    let targetSquad: BattleSquadSim | undefined;
    let spawnSquadId = squadIndex;
    let spawnCol: number;
    let spawnRow: number;

    if (myArmy && enemyArmy) {
      const placed = findSummonSquadAndCell(myArmy, enemyArmy, grid);
      if (!placed) break;
      targetSquad = placed.squad;
      spawnSquadId = placed.squad.id;
      spawnCol = placed.col;
      spawnRow = placed.row;
    } else {
      const spot = findNearestFreeCell(grid, nearCol, nearRow, team);
      if (!spot) break;
      spawnCol = spot.col;
      spawnRow = spot.row;
    }

    const summoned = new GridActor({
      id: `sum_${team}_${++summonSeq}`,
      unitEntryId: `summoned_${kind}`,
      team,
      squadIndex: spawnSquadId,
      speed: 'SLOW',
      loadout: { ...loadout },
      col: spawnCol,
      row: spawnRow,
      bonusDef: 0,
    });
    if (kind === 'immortal_warrior') {
      summoned.stats.race = 'immortal';
    }
    if (!grid.place(summoned)) continue;
    actors.push(summoned);
    myArmy?.addSummonedActor(summoned, targetSquad);

    events.emit({ type: 'unit_raise', actorId: summoned.id, team, kind, x: summoned.x, y: summoned.y });
    events.emit({
      type: 'spell_cast',
      casterId: summoned.id,
      team,
      label: kind === 'demon_warrior' ? 'Quỷ Trỗi Dậy!' : kind === 'immortal_warrior' ? 'Bất Tử Trỗi Dậy!' : 'Tử Linh Trỗi Dậy!',
      damageType: 'dark',
      x: summoned.x,
      y: summoned.y,
    });

    if (kind === 'undead') {
      for (const ally of actors) {
        if (ally.alive && ally.team === team && ally.stats.onStarts.includes('yasur_mythic')) {
          ally.maxDef += 1;
          ally.def += 1;
          ally.bonusAttacks.dark = (ally.bonusAttacks.dark ?? 0) + 1;
        }
      }
    }
  }
}

export function handleActorDeath(params: {
  dead: GridActor;
  actors: GridActor[];
  grid: BattleGrid;
  events: BattleEventBus;
  pendingRaises: PendingRaiseEntry[];
  onInstantTeamLoss?: (losingTeam: Team) => void;
}): void {
  const { dead, actors, grid, events, pendingRaises, onInstantTeamLoss } = params;
  if (dead.deathHandled) return;
  dead.deathHandled = true;
  grid.remove(dead);

  for (const eff of dead.stats.onDeathEffects) {
    if (eff.instantLoseBattle) {
      onInstantTeamLoss?.(dead.team);
      for (const ally of actors) {
        if (ally.alive && ally.team === dead.team) {
          ally.applyDamage(ally.def + 9999);
          grid.remove(ally);
        }
      }
      return;
    }

    if (eff.explodeRadius && eff.explodePower && eff.explodeDamageType) {
      const r = eff.explodeRadius;
      const victims = actors.filter(
        (a) =>
          a.alive &&
          a.id !== dead.id &&
          Math.abs(a.col - dead.col) <= r &&
          Math.abs(a.row - dead.row) <= r,
      );
      events.emit({
        type: 'splash_impact',
        x: dead.x,
        y: dead.y,
        color: eff.explodeDamageType === 'dark' ? 0x9b4dff : 0xff6e24,
        radius: 26 + r * 14,
        vfxId: getDeathExplodeVfxId(r, eff.explodeDamageType, dead.loadout),
        team: dead.team,
      });
      for (const v of victims) {
        const res = resolveMultiTypeDamage({
          attacks: { [eff.explodeDamageType]: eff.explodePower },
          target: v,
          events,
        });
        if (res.killed) {
          handleActorDeath({ dead: v, actors, grid, events, pendingRaises, onInstantTeamLoss });
        }
      }
    }

    if (eff.raiseDelaySec && eff.raiseKind) {
      const count = eff.raiseCount ?? 1;
      for (let i = 0; i < count; i += 1) {
        pendingRaises.push({
          team: dead.team,
          squadIndex: dead.squadIndex,
          col: dead.col,
          row: dead.row,
          turnsLeft: eff.raiseDelaySec,
          kind: eff.raiseKind,
        });
      }
    }

    if (eff.buffRace) {
      for (const unit of actors) {
        if (!unit.alive || !actorMatchesRace(unit.stats.race, unit.stats.alsoHuman, unit.stats.isArtillery, eff.buffRace)) {
          continue;
        }
        if (eff.buffDef) {
          unit.maxDef += eff.buffDef;
          unit.def += eff.buffDef;
        }
        if (eff.buffAtk) {
          unit.bonusAttacks[eff.buffAtk.type] = (unit.bonusAttacks[eff.buffAtk.type] ?? 0) + eff.buffAtk.amount;
        }
      }
    }
  }
}
