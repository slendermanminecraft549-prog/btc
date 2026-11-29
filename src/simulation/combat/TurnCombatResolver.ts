import type { BattleEventBus } from '../../shared/events';
import { ALL_DAMAGE_TYPES, type DamageMap, type Team } from '../../shared/types';
import type { BattleGrid } from '../squads/BattleGrid';
import type { BattleArmySim } from '../squads/BattleSquadSim';
import { checkAttackRay } from '../squads/SquadMover';
import type { GridActor } from '../units/GridActor';
import { resolveMultiTypeDamage } from './DamageFormula';
import { handleActorDeath, spawnRaisedWarrior, type PendingRaiseEntry } from './DeathAndSummonEffects';
import type { ProjectileSim } from './ProjectileSim';
import { buildAuraAttackLookup, executeWizardSpell, findCasterTargetInRange } from './SpellAndAura';
import { getArtilleryProjectileVisual, getWeaponTriggerVfxId } from './VfxEventMapper';

export function lockTargetsForNewTurn(actors: GridActor[], grid: BattleGrid): boolean {
  let anyCombat = false;
  for (const actor of actors) {
    if (!actor.alive) continue;
    if (actor.larvaTurns > 0) {
      actor.canAttackThisTurn = false;
      actor.state = actor.movedThisTurn ? 'move' : 'idle';
      continue;
    }
    if (actor.stats.isCaster) {
      if (actor.chargeTurns > 0) actor.chargeTurns -= 1;
      if (actor.chargeTurns <= 0 && findCasterTargetInRange(actor, actors)) {
        actor.canAttackThisTurn = true;
        anyCombat = true;
      }
    } else {
      if (actor.stats.isRanged && actor.chargeTurns > 0) actor.chargeTurns -= 1;
      const target = checkAttackRay(actor, grid);
      if (target && (!actor.stats.isRanged || actor.chargeTurns <= 0)) {
        actor.focusTargetId = target.id;
        actor.canAttackThisTurn = true;
        anyCombat = true;
      }
    }
    actor.state = actor.canAttackThisTurn ? (actor.stats.isCaster ? 'cast' : 'attack') : actor.movedThisTurn ? 'move' : 'idle';
  }
  return anyCombat;
}

export function triggerTurnAttackAnimations(actors: GridActor[]): void {
  for (const actor of actors) {
    if (!actor.alive || !actor.canAttackThisTurn) continue;
    if (actor.stats.isCaster ? actor.stats.spell : actors.some((a) => a.id === actor.focusTargetId && a.alive)) {
      actor.attackSeq += 1;
    }
  }
}

export function resolveSimultaneousTurnAttacks(params: {
  actors: GridActor[]; grid: BattleGrid; projectiles: ProjectileSim; events: BattleEventBus;
  army1?: BattleArmySim; army2?: BattleArmySim; pendingRaises?: PendingRaiseEntry[];
  onInstantTeamLoss?: (losingTeam: Team) => void;
}): void {
  const { actors, grid, projectiles, events, army1, army2, pendingRaises = [], onInstantTeamLoss } = params;
  const auraLookup = buildAuraAttackLookup(actors);
  const meleeStrikes: Array<{ attacker: GridActor; target: GridActor }> = [];
  const selfDestructActors: GridActor[] = [];

  for (const actor of [...actors]) {
    if (!actor.alive || !actor.canAttackThisTurn) continue;

    if (actor.stats.isCaster) {
      if (actor.stats.spell) {
        actor.attackFlash = 0.25;
        executeWizardSpell({ caster: actor, actors, grid, projectiles, events, auraLookup, army1, army2, pendingRaises, onInstantTeamLoss });
      }
      actor.chargeTurns = actor.maxChargeTurns;
      continue;
    }

    const target = actors.find((a) => a.id === actor.focusTargetId && a.alive);
    if (!target) continue;

    actor.attackFlash = 0.25;

    if (actor.stats.isRanged && !actor.stats.meleeSplash) {
      actor.chargeTurns = actor.maxChargeTurns;
      const bonus = auraLookup.getAttackBonus(actor);
      const mergedAttacks: DamageMap = {};
      for (const dt of ALL_DAMAGE_TYPES) {
        const v = (actor.stats.attacks[dt] ?? 0) + (bonus[dt] ?? 0);
        if (v > 0) mergedAttacks[dt] = v;
      }
      const projVis = actor.stats.isArtillery ? getArtilleryProjectileVisual(actor.stats.artilleryVisual) : 'arrow';
      projectiles.spawn({
        ownerId: actor.id, team: actor.team,
        visual: projVis,
        startX: actor.x, startY: actor.y - 10, targetX: target.x, targetY: target.y - 6,
        targetCol: target.col, targetRow: target.row, targetActorId: target.id,
        attacks: mergedAttacks, splashCols: actor.stats.splashCols, splashRows: actor.stats.splashRows,
        pierceBehindCases: actor.stats.pierceBehindCases,
      });
      events.emit({
        type: 'ranged_fire',
        actorId: actor.id,
        weaponKind: actor.stats.weaponKind,
        artilleryVisual: actor.stats.artilleryVisual,
        projectileVisual: projVis,
      });
      if (actor.stats.selfDestructOnFire) selfDestructActors.push(actor);
      if (actor.stats.selfRecoilDmg > 0) {
        const recRes = resolveMultiTypeDamage({ attacks: { explosion: actor.stats.selfRecoilDmg }, target: actor, events });
        if (recRes.killed) selfDestructActors.push(actor);
      }
    } else {
      if (actor.stats.isRanged) actor.chargeTurns = actor.maxChargeTurns;
      meleeStrikes.push({ attacker: actor, target });
    }
  }

  const killedActors = new Set<GridActor>();
  const markDead = (killer: GridActor | undefined, dead: GridActor) => {
    if (killedActors.has(dead)) return;
    killedActors.add(dead);
    if (killer) applyOnKillTriggers({ killer, actors, grid, army1, army2, events });
  };

  for (const { attacker, target } of meleeStrikes) {
    attacker.attackCounter += 1;
    const bonusAttacks = auraLookup.getAttackBonus(attacker);

    if (attacker.stats.meleeSplash && attacker.stats.splashCols > 0 && attacker.stats.splashRows > 0) {
      const dir = attacker.team === 'player' ? 1 : -1;
      const startCol = attacker.getFrontCol() + dir;
      const hitSet = new Set<GridActor>();
      for (let dc = 0; dc < attacker.stats.splashCols; dc += 1) {
        for (let dr = 0; dr < attacker.stats.splashRows; dr += 1) {
          const occ = grid.getAt(startCol + dir * dc, attacker.row + dr);
          if (occ && occ.team !== attacker.team) hitSet.add(occ);
        }
      }
      if (hitSet.size === 0 && target.alive) hitSet.add(target);
      const splashVfx = getWeaponTriggerVfxId(attacker.loadout.weaponId, attacker.stats.artilleryVisual);
      if (splashVfx) {
        events.emit({ type: 'vfx_play', vfxId: splashVfx, x: attacker.x, y: attacker.y, team: attacker.team });
      } else if (attacker.stats.artilleryVisual) {
        events.emit({
          type: 'ranged_fire',
          actorId: attacker.id,
          weaponKind: attacker.stats.weaponKind,
          artilleryVisual: attacker.stats.artilleryVisual,
        });
      }
      for (const st of hitSet) {
        const sRes = resolveMultiTypeDamage({
          attacks: attacker.stats.attacks,
          bonusAttacks,
          bonusResists: auraLookup.getResistBonus(st),
          target: st,
          events,
        });
        if (sRes.killed) markDead(attacker, st);
      }
    } else {
      const unarmed = !attacker.loadout.weaponId && !attacker.stats.isArtillery;
      const hitSet = new Set<GridActor>([target]);
      if (attacker.stats.pierceBehindCases > 0) {
        const dir = attacker.team === 'player' ? 1 : -1;
        const backCol = attacker.team === 'player' ? target.col + target.stats.caseWidth - 1 : target.col;
        for (let step = 1; step <= attacker.stats.pierceBehindCases; step += 1) {
          const behind = grid.getAt(backCol + dir * step, target.row);
          if (behind && behind.alive && behind.team !== attacker.team) hitSet.add(behind);
        }
      }
      for (const hitTarget of hitSet) {
        const res = resolveMultiTypeDamage({ attacks: attacker.stats.attacks, bonusAttacks, bonusResists: auraLookup.getResistBonus(hitTarget), unarmed, target: hitTarget, events });
        if (res.killed) markDead(attacker, hitTarget);
      }
    }

    const trig = attacker.stats.onAttackTrigger;
    if (trig && attacker.attackCounter % trig.everyNthAttack === 0) {
      const hitTargets = new Set<GridActor>();
      if (trig.meleeAoE) {
        for (const u of actors) {
          if (u.alive && Math.abs(u.getFrontCol() - target.getFrontCol()) <= 2) hitTargets.add(u);
        }
      } else {
        const dir = attacker.team === 'player' ? 1 : -1;
        const backCol = attacker.team === 'player' ? target.col + target.stats.caseWidth - 1 : target.col;
        if (target.alive) hitTargets.add(target);
        for (let step = 1; step <= trig.behindCases; step += 1) {
          const behind = grid.getAt(backCol + dir * step, target.row);
          if (behind && behind.team !== attacker.team) hitTargets.add(behind);
        }
      }
      const trigVfx = getWeaponTriggerVfxId(attacker.loadout.weaponId, null);
      if (trigVfx) events.emit({ type: 'vfx_play', vfxId: trigVfx, x: target.x, y: target.y, team: attacker.team });
      for (const lt of hitTargets) {
        const tRes = resolveMultiTypeDamage({ attacks: { [trig.damageType]: trig.power }, bonusResists: auraLookup.getResistBonus(lt), target: lt, events });
        if (tRes.killed) markDead(attacker, lt);
      }
    }
  }

  for (const selfDead of selfDestructActors) {
    if (selfDead.alive) {
      selfDead.applyDamage(selfDead.def + 9999);
      events.emit({ type: 'actor_die', actorId: selfDead.id, team: selfDead.team, x: selfDead.x, y: selfDead.y, loadout: selfDead.loadout, caseWidth: selfDead.stats.caseWidth, caseHeight: selfDead.stats.caseHeight });
    }
    killedActors.add(selfDead);
  }
  for (const dead of killedActors) {
    handleActorDeath({ dead, actors, grid, events, pendingRaises, onInstantTeamLoss });
  }
}

export function applyOnKillTriggers(params: {
  killer: GridActor; actors: GridActor[]; grid: BattleGrid;
  army1?: BattleArmySim; army2?: BattleArmySim; events: BattleEventBus;
}): void {
  const { killer, actors, grid, army1, army2, events } = params;
  if (!killer.alive) return;
  if (killer.stats.onKillDefBonus > 0) {
    const b = killer.stats.onKillDefBonus;
    killer.maxDef += b; killer.def += b;
    events.emit({ type: 'def_recover', actorId: killer.id, x: killer.x, y: killer.y, amount: b });
  }
  if (killer.stats.onKillSquadDefBonus > 0) {
    const sqBonus = killer.stats.onKillSquadDefBonus;
    for (const ally of actors) {
      if (!ally.alive || ally.team !== killer.team || ally.squadIndex !== killer.squadIndex) continue;
      ally.maxDef += sqBonus; ally.def += sqBonus;
      events.emit({ type: 'def_recover', actorId: ally.id, x: ally.x, y: ally.y, amount: sqBonus });
    }
  }
  for (const eff of killer.stats.onKillEffects) {
    if (eff.selfDefRecover) {
      const r = killer.recoverDef(eff.selfDefRecover);
      if (r > 0) events.emit({ type: 'def_recover', actorId: killer.id, x: killer.x, y: killer.y, amount: Math.round(r) });
    }
    if (eff.squadDefRecover) {
      for (const ally of actors) {
        if (ally.alive && ally.team === killer.team && ally.squadIndex === killer.squadIndex) {
          const r = ally.recoverDef(eff.squadDefRecover);
          if (r > 0) events.emit({ type: 'def_recover', actorId: ally.id, x: ally.x, y: ally.y, amount: Math.round(r) });
        }
      }
    }
    if (eff.selfAtkGain) killer.bonusAttacks[eff.selfAtkGain.type] = (killer.bonusAttacks[eff.selfAtkGain.type] ?? 0) + eff.selfAtkGain.amount;
    if (eff.raiseUndead) {
      spawnRaisedWarrior({ kind: 'undead', team: killer.team, squadIndex: killer.squadIndex, nearCol: killer.col, nearRow: killer.row, actors, grid, army1, army2, events });
    }
  }
}
