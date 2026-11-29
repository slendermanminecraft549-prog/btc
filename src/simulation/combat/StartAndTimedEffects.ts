import type { BattleEventBus } from '../../shared/events';
import type { Team } from '../../shared/types';
import type { BattleGrid } from '../squads/BattleGrid';
import type { BattleArmySim } from '../squads/BattleSquadSim';
import { actorMatchesRace } from '../units/EquipmentStats';
import type { GridActor } from '../units/GridActor';
import { resolveMultiTypeDamage } from './DamageFormula';
import {
  handleActorDeath,
  spawnRaisedWarrior,
  type PendingRaiseEntry,
} from './DeathAndSummonEffects';
import { auraAppliesToActor } from './SpellAndAura';
import { getTimedEffectVfxId } from './VfxEventMapper';

export function syncDynamicChargeAuras(actors: GridActor[], resetCasterCharge = false): void {
  for (const actor of actors) {
    if (!actor.alive || (!actor.stats.isCaster && !actor.stats.isRanged)) continue;
    let castMod = 0;
    let reloadMod = 0;
    for (const source of actors) {
      if (!source.alive) continue;
      for (const aura of source.stats.auras) {
        if (!auraAppliesToActor(source, actor, aura)) continue;
        if (aura.castTimeModSec) castMod += aura.castTimeModSec;
        if (aura.reloadTimeModSec) reloadMod += aura.reloadTimeModSec;
      }
    }
    if (actor.stats.isCaster) {
      actor.maxChargeTurns = Math.max(2, actor.baseMaxChargeTurns + castMod);
      actor.chargeTurns = resetCasterCharge ? actor.maxChargeTurns : Math.min(actor.chargeTurns, actor.maxChargeTurns);
    } else if (actor.stats.isRanged) {
      actor.maxChargeTurns = Math.max(2, actor.baseMaxChargeTurns + reloadMod);
      actor.chargeTurns = Math.min(actor.chargeTurns, actor.maxChargeTurns);
    }
  }
}

export function applyBattleStartEffects(actors: GridActor[]): void {
  // 1. Apply starting DEF auras and initial Cast/Reload-Time auras across squad / army / enemy_army / all
  for (const actor of actors) {
    if (!actor.alive) continue;
    let defDelta = 0;
    for (const source of actors) {
      if (!source.alive) continue;
      for (const aura of source.stats.auras) {
        if (aura.defBonus && auraAppliesToActor(source, actor, aura)) defDelta += aura.defBonus;
      }
    }
    if (defDelta !== 0) {
      actor.maxDef = Math.max(1, actor.maxDef + defDelta);
      actor.def = actor.maxDef;
    }
  }
  syncDynamicChargeAuras(actors, true);

  // 2. Apply SWF OnStartEffectEnum triggers
  for (const actor of actors) {
    if (!actor.alive || actor.stats.onStarts.length === 0) continue;
    for (const kind of actor.stats.onStarts) {
      if (kind === 'tuloran_plate') {
        const humans = actors.filter(
          (a) => a.alive && a.team === actor.team && actorMatchesRace(a.stats.race, a.stats.alsoHuman, a.stats.isArtillery, 'human'),
        ).length;
        actor.maxDef += humans;
        actor.def += humans;
      } else if (kind === 'ancient_blade') {
        const mythics = actors.filter((a) => a.alive && a.team === actor.team && a.stats.isMythic).length;
        if (mythics > 0) actor.bonusAttacks.slash = (actor.bonusAttacks.slash ?? 0) + mythics * 2;
      } else if (kind === 'ancient_armor') {
        const mythics = actors.filter((a) => a.alive && a.team === actor.team && a.stats.isMythic).length;
        actor.maxDef += mythics * 2;
        actor.def += mythics * 2;
      } else if (kind === 'rampager_armor') {
        const enemies = actors.filter((a) => a.alive && a.team !== actor.team).length;
        actor.maxDef += enemies;
        actor.def += enemies;
      } else if (kind === 'yasur_mythic') {
        const undeads = actors.filter(
          (a) => a.alive && a.team === actor.team && actorMatchesRace(a.stats.race, a.stats.alsoHuman, a.stats.isArtillery, 'undead'),
        ).length;
        actor.maxDef += undeads;
        actor.def += undeads;
        if (undeads > 0) actor.bonusAttacks.dark = (actor.bonusAttacks.dark ?? 0) + undeads;
      } else if (kind === 'aodan_mythic') {
        for (const g of actors) {
          if (g.alive && actorMatchesRace(g.stats.race, g.stats.alsoHuman, g.stats.isArtillery, 'construct') && g.selfDestructTurns > 0) {
            g.selfDestructTurns += 30;
          }
        }
      } else if (kind === 'insectoid_queen_armor') {
        for (const ins of actors) {
          if (ins.alive && ins.larvaTurns > 0) {
            ins.larvaTurns = Math.max(1, ins.larvaTurns - 5);
          }
        }
      }
    }
  }
}

export function processTurnTimedEffects(params: {
  actors: GridActor[];
  grid: BattleGrid;
  army1?: BattleArmySim;
  army2?: BattleArmySim;
  events: BattleEventBus;
  pendingRaises?: PendingRaiseEntry[];
  onInstantTeamLoss?: (losingTeam: Team) => void;
}): void {
  const { actors, grid, army1, army2, events, pendingRaises = [], onInstantTeamLoss } = params;

  // 1. Tick delayed corpse raises (Cultist Robe 4s, Nataobethian Orb 4s, Undead Horse 8s, Baxian Robe 10s, Immortal Armor 12s)
  for (let i = pendingRaises.length - 1; i >= 0; i -= 1) {
    const entry = pendingRaises[i];
    entry.turnsLeft -= 1;
    if (entry.turnsLeft <= 0) {
      pendingRaises.splice(i, 1);
      spawnRaisedWarrior({
        kind: entry.kind,
        team: entry.team,
        squadIndex: entry.squadIndex,
        nearCol: entry.col,
        nearRow: entry.row,
        actors,
        grid,
        army1,
        army2,
        events,
      });
    }
  }

  // 2. Tick active actors' larva morph, self-destruct, and periodic timed effects
  const snapshotActors = [...actors];
  for (const actor of snapshotActors) {
    if (!actor.alive) continue;
    actor.activeTurns += 1;

    if (actor.larvaTurns > 0) {
      actor.larvaTurns -= 1;
      if (actor.larvaTurns === 0) {
        events.emit({ type: 'vfx_play', vfxId: 'FX_LARVA', x: actor.x, y: actor.y, team: actor.team });
        events.emit({
          type: 'spell_cast',
          casterId: actor.id,
          team: actor.team,
          label: 'Côn Trùng Nở!',
          damageType: 'poison',
          x: actor.x,
          y: actor.y,
        });
      }
    }

    if (actor.selfDestructTurns > 0 && actor.activeTurns >= actor.selfDestructTurns) {
      actor.applyDamage(actor.def + 999);
      events.emit({
        type: 'actor_die', actorId: actor.id, team: actor.team, x: actor.x, y: actor.y,
        loadout: actor.loadout, caseWidth: actor.stats.caseWidth, caseHeight: actor.stats.caseHeight,
      });
      handleActorDeath({ dead: actor, actors, grid, events, pendingRaises, onInstantTeamLoss });
      continue;
    }

    if (actor.stats.regenDefPer10Sec > 0 && actor.activeTurns % 10 === 0) {
      const coveredByTimed = actor.stats.timedEffects
        .filter((e) => e.kind === 'recover_self_def' && e.everySec === 10)
        .reduce((sum, e) => sum + (e.amount ?? 1), 0);
      const extraRegen = actor.stats.regenDefPer10Sec - coveredByTimed;
      if (extraRegen > 0) {
        const rec = actor.recoverDef(extraRegen);
        if (rec > 0) {
          events.emit({ type: 'vfx_play', vfxId: 'FX_HEAL', x: actor.x, y: actor.y, team: actor.team });
          events.emit({ type: 'def_recover', actorId: actor.id, x: actor.x, y: actor.y, amount: Math.round(rec) });
        }
      }
    }

    for (const eff of actor.stats.timedEffects) {
      if (eff.kind === 'larva_morph' || eff.kind === 'self_destruct') continue;
      if (actor.activeTurns % eff.everySec !== 0) continue;
      const amt = eff.amount ?? 1;
      const timedVfx = getTimedEffectVfxId(eff.kind);
      if (timedVfx) events.emit({ type: 'vfx_play', vfxId: timedVfx, x: actor.x, y: actor.y, team: actor.team });

      if (eff.kind === 'recover_self_def') {
        const rec = actor.recoverDef(amt);
        if (rec > 0) events.emit({ type: 'def_recover', actorId: actor.id, x: actor.x, y: actor.y, amount: Math.round(rec) });
      } else if (eff.kind === 'gain_self_def') {
        actor.maxDef += amt;
        actor.def += amt;
        events.emit({ type: 'def_recover', actorId: actor.id, x: actor.x, y: actor.y, amount: amt });
      } else if (eff.kind === 'army_gain_def') {
        for (const ally of actors) {
          if (ally.alive && ally.team === actor.team) {
            ally.maxDef += amt;
            ally.def += amt;
          }
        }
      } else if (eff.kind === 'army_lose_def') {
        for (const ally of [...actors]) {
          if (ally.alive && ally.team === actor.team && ally.applyDamage(amt)) {
            events.emit({ type: 'actor_die', actorId: ally.id, team: ally.team, x: ally.x, y: ally.y });
            handleActorDeath({ dead: ally, actors, grid, events, pendingRaises, onInstantTeamLoss });
          }
        }
      } else if (eff.kind === 'vermin_lose_def') {
        for (const v of [...actors]) {
          if (v.alive && actorMatchesRace(v.stats.race, v.stats.alsoHuman, v.stats.isArtillery, 'vermin') && v.applyDamage(amt)) {
            events.emit({ type: 'actor_die', actorId: v.id, team: v.team, x: v.x, y: v.y });
            handleActorDeath({ dead: v, actors, grid, events, pendingRaises, onInstantTeamLoss });
          }
        }
      } else if (eff.kind === 'army_poison_dmg') {
        for (const ally of [...actors]) {
          if (ally.alive && ally.team === actor.team) {
            const r = resolveMultiTypeDamage({ attacks: { poison: amt }, target: ally, events });
            if (r.killed) handleActorDeath({ dead: ally, actors, grid, events, pendingRaises, onInstantTeamLoss });
          }
        }
      } else if (eff.kind === 'all_fire_dmg') {
        for (const u of [...actors]) {
          if (u.alive) {
            const r = resolveMultiTypeDamage({ attacks: { fire: amt }, target: u, events });
            if (r.killed) handleActorDeath({ dead: u, actors, grid, events, pendingRaises, onInstantTeamLoss });
          }
        }
      } else if (eff.kind === 'zamaroth_sword') {
        for (const u of [...actors]) {
          if (!u.alive) continue;
          if (actorMatchesRace(u.stats.race, u.stats.alsoHuman, u.stats.isArtillery, 'demon')) {
            u.bonusAttacks.dark = (u.bonusAttacks.dark ?? 0) + amt;
          } else {
            const r = resolveMultiTypeDamage({ attacks: { dark: amt }, target: u, events });
            if (r.killed) handleActorDeath({ dead: u, actors, grid, events, pendingRaises, onInstantTeamLoss });
          }
        }
      }
    }
  }
}
