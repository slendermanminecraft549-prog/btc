import type { BattleEventBus } from '../../shared/events';
import { ALL_DAMAGE_TYPES, type AuraSpec, type DamageMap, type DamageType, type Team } from '../../shared/types';
import type { BattleGrid } from '../squads/BattleGrid';
import type { BattleArmySim } from '../squads/BattleSquadSim';
import { actorMatchesRace } from '../units/EquipmentStats';
import type { GridActor } from '../units/GridActor';
import { resolveMultiTypeDamage } from './DamageFormula';
import {
  handleActorDeath,
  spawnRaisedWarrior,
  transformActorToDemonWarrior,
  type PendingRaiseEntry,
} from './DeathAndSummonEffects';
import type { ProjectileSim } from './ProjectileSim';
import { getSpellSplashAnchor, getSpellVfxId } from './VfxEventMapper';

export interface AuraBonusLookup {
  getAttackBonus: (actor: GridActor) => DamageMap;
  getResistBonus: (actor: GridActor) => DamageMap;
}

export function auraAppliesToActor(source: GridActor, target: GridActor, aura: AuraSpec): boolean {
  const scopeOk =
    aura.target === 'all' ||
    (aura.target === 'army' && source.team === target.team) ||
    (aura.target === 'enemy_army' && source.team !== target.team) ||
    (aura.target === 'squad' && source.team === target.team && source.squadIndex === target.squadIndex);
  if (!scopeOk) return false;
  return actorMatchesRace(target.stats.race, target.stats.alsoHuman, target.stats.isArtillery, aura.raceFilter);
}

export function buildAuraAttackLookup(actors: GridActor[]): AuraBonusLookup {
  return {
    getAttackBonus(actor: GridActor): DamageMap {
      const bonus: DamageMap = { ...actor.bonusAttacks };
      for (const source of actors) {
        if (!source.alive) continue;
        for (const aura of source.stats.auras) {
          if (!auraAppliesToActor(source, actor, aura)) continue;
          if (aura.atkType && aura.atkBonus) {
            bonus[aura.atkType] = (bonus[aura.atkType] ?? 0) + aura.atkBonus;
          }
          if (aura.attacks) {
            for (const dt of ALL_DAMAGE_TYPES) {
              if (aura.attacks[dt]) bonus[dt] = (bonus[dt] ?? 0) + (aura.attacks[dt] ?? 0);
            }
          }
        }
      }
      return bonus;
    },
    getResistBonus(actor: GridActor): DamageMap {
      const bonus: DamageMap = {};
      for (const source of actors) {
        if (!source.alive) continue;
        for (const aura of source.stats.auras) {
          if (!aura.resists || !auraAppliesToActor(source, actor, aura)) continue;
          for (const dt of ALL_DAMAGE_TYPES) {
            if (aura.resists[dt]) bonus[dt] = (bonus[dt] ?? 0) + (aura.resists[dt] ?? 0);
          }
        }
      }
      return bonus;
    },
  };
}

function isLivingNonDemon(a: GridActor): boolean {
  if (a.stats.isArtillery) return false;
  return a.stats.race !== 'undead' && a.stats.race !== 'demon' && a.stats.race !== 'immortal';
}

export function findCasterTargetInRange(caster: GridActor, actors: GridActor[]): GridActor | null {
  const kind = caster.stats.spell?.kind;
  if (kind === 'morph_demon' || kind === 'morph_squad_demon' || kind === 'heal_squad_def') {
    return caster;
  }
  const enemies = actors.filter((a) => a.alive && a.team !== caster.team);
  if (enemies.length === 0) return null;
  if (caster.stats.rangeCases >= 46) return pickFrontmostEnemy(caster.team, enemies);

  const myFront = caster.getFrontCol();
  const inRange = enemies.filter((e) => {
    const dist = caster.team === 'player' ? e.col - myFront : myFront - e.getFrontCol();
    return dist >= -1 && dist <= caster.stats.rangeCases;
  });
  if (inRange.length === 0) return null;
  const sameRow = inRange.filter((e) => e.row === caster.row);
  return pickFrontmostEnemy(caster.team, sameRow.length > 0 ? sameRow : inRange);
}

export function executeWizardSpell(params: {
  caster: GridActor;
  actors: GridActor[];
  grid: BattleGrid;
  projectiles: ProjectileSim;
  events: BattleEventBus;
  auraLookup?: AuraBonusLookup;
  army1?: BattleArmySim;
  army2?: BattleArmySim;
  pendingRaises?: PendingRaiseEntry[];
  onInstantTeamLoss?: (losingTeam: Team) => void;
}): void {
  const { caster, actors, grid, projectiles, events, auraLookup, army1, army2, pendingRaises = [], onInstantTeamLoss } = params;
  const spell = caster.stats.spell;
  if (!spell) return;

  caster.state = 'cast';
  caster.attackFlash = 0.35;
  const dmgType: DamageType = spell.damageType ?? 'fire';
  const spellVfx = getSpellVfxId(caster.loadout.weaponId, spell.kind, dmgType);

  if (spell.kind === 'morph_demon') {
    transformActorToDemonWarrior(caster, events);
    return;
  }
  if (spell.kind === 'morph_squad_demon') {
    for (const ally of actors) {
      if (ally.alive && ally.team === caster.team && ally.squadIndex === caster.squadIndex) transformActorToDemonWarrior(ally, events);
    }
    return;
  }

  const spawnSecondaryBolt = (type: DamageType, power: number) => {
    const t = findCasterTargetInRange(caster, actors);
    if (t && t !== caster) {
      const vis = damageTypeToVisual(type);
      projectiles.spawn({
        ownerId: caster.id, team: caster.team, visual: vis,
        startX: caster.x, startY: caster.y - 16, targetX: t.x, targetY: t.y - 8,
        targetCol: t.col, targetRow: t.row, targetActorId: t.id, attacks: { [type]: power },
      });
      events.emit({ type: 'ranged_fire', actorId: caster.id, projectileVisual: vis });
    }
  };

  if (spell.kind === 'heal_squad_def' || spell.kind === 'heal_squad_single') {
    for (const ally of actors) {
      if (ally.alive && ally.team === caster.team && ally.squadIndex === caster.squadIndex) {
        const rec = ally.recoverDef(spell.power);
        if (rec > 0) events.emit({ type: 'def_recover', actorId: ally.id, x: ally.x, y: ally.y, amount: Math.round(rec) });
        events.emit({ type: 'vfx_play', vfxId: 'FX_ANGELIC_BUFF', x: ally.x, y: ally.y, team: ally.team });
      }
    }
    if (spell.kind === 'heal_squad_single') spawnSecondaryBolt('holy', spell.secondaryPower ?? 5);
    events.emit({ type: 'spell_cast', casterId: caster.id, team: caster.team, label: spell.label, damageType: dmgType, weaponId: caster.loadout.weaponId, x: caster.x, y: caster.y });
    return;
  }
  if (spell.kind === 'heal_all_non_undead_single') {
    let anyVfx = false;
    for (const u of actors) {
      if (!u.alive || !isLivingNonDemon(u)) continue;
      const rec = u.recoverDef(spell.power);
      if (rec > 0) {
        events.emit({ type: 'def_recover', actorId: u.id, x: u.x, y: u.y, amount: Math.round(rec) });
        events.emit({ type: 'vfx_play', vfxId: 'FX_ANGELIC_BUFF', x: u.x, y: u.y, team: u.team });
        anyVfx = true;
      }
    }
    if (!anyVfx) events.emit({ type: 'vfx_play', vfxId: 'FX_ANGELIC_BUFF', x: caster.x, y: caster.y, team: caster.team });
    spawnSecondaryBolt('holy', spell.secondaryPower ?? 10);
    events.emit({ type: 'spell_cast', casterId: caster.id, team: caster.team, label: spell.label, damageType: 'holy', weaponId: caster.loadout.weaponId, x: caster.x, y: caster.y });
    return;
  }
  if (spell.kind === 'buff_squad_atk_single') {
    for (const ally of actors) {
      if (ally.alive && ally.team === caster.team && ally.squadIndex === caster.squadIndex) {
        ally.bonusAttacks[dmgType] = (ally.bonusAttacks[dmgType] ?? 0) + spell.power;
        events.emit({ type: 'vfx_play', vfxId: 'FX_DEMONIC_BUFF', x: ally.x, y: ally.y, team: ally.team });
      }
    }
    spawnSecondaryBolt(dmgType, spell.secondaryPower ?? 5);
    events.emit({ type: 'spell_cast', casterId: caster.id, team: caster.team, label: spell.label, damageType: dmgType, weaponId: caster.loadout.weaponId, x: caster.x, y: caster.y });
    return;
  }
  if (spell.kind === 'raise_undead_single') {
    spawnRaisedWarrior({ kind: 'undead', team: caster.team, squadIndex: caster.squadIndex, nearCol: caster.col, nearRow: caster.row, actors, grid, army1, army2, events });
    spawnSecondaryBolt('dark', spell.secondaryPower ?? 5);
    events.emit({ type: 'spell_cast', casterId: caster.id, team: caster.team, label: spell.label, damageType: 'dark', weaponId: caster.loadout.weaponId, x: caster.x, y: caster.y });
    return;
  }

  const enemies = actors.filter((a) => a.alive && a.team !== caster.team);
  if (enemies.length === 0) return;

  if (spell.kind === 'single') {
    const primaryTarget = findCasterTargetInRange(caster, actors);
    if (!primaryTarget) return;
    const vis = damageTypeToVisual(dmgType);
    projectiles.spawn({
      ownerId: caster.id, team: caster.team, visual: vis,
      startX: caster.x, startY: caster.y - 16, targetX: primaryTarget.x, targetY: primaryTarget.y - 8,
      targetCol: primaryTarget.col, targetRow: primaryTarget.row, targetActorId: primaryTarget.id,
      attacks: spell.attacks ?? { [dmgType]: spell.power },
    });
    events.emit({ type: 'ranged_fire', actorId: caster.id, projectileVisual: vis });
  } else {
    const frontEnemy = pickFrontmostEnemy(caster.team, enemies);
    let hitTargets: GridActor[];
    if (spell.kind === 'all_units') {
      hitTargets = actors.filter((a) => a.alive);
    } else if (spell.kind === 'all_enemies') {
      hitTargets = enemies;
    } else if (spell.kind === 'all_non_undead_dmg') {
      hitTargets = actors.filter((a) => a.alive && isLivingNonDemon(a));
    } else if (spell.kind === 'full_line') {
      hitTargets = enemies.filter((e) =>
        e.row <= caster.row &&
        e.row + e.stats.caseHeight > caster.row &&
        (caster.team === 'player' ? e.col >= caster.getFrontCol() : e.getFrontCol() <= caster.col),
      );
    } else if (spell.kind === 'first_3_lines') {
      hitTargets = enemies.filter((e) => Math.abs(e.col - frontEnemy.col) <= 2);
    } else if (spell.kind === 'melee') {
      const meleeUnits = actors.filter((a) => a.alive && Math.abs(a.getFrontCol() - frontEnemy.getFrontCol()) <= 2);
      hitTargets = meleeUnits.some((a) => a.team === caster.team)
        ? meleeUnits
        : enemies.filter((e) => Math.abs(e.col - frontEnemy.col) <= 1);
    } else {
      hitTargets = enemies.filter((e) => Math.abs(e.col - frontEnemy.col) <= 1);
    }

    const spellAttacks = spell.attacks ?? { [dmgType]: spell.power };
    for (const target of [...hitTargets]) {
      if (!target.alive) continue;
      const res = resolveMultiTypeDamage({ attacks: spellAttacks, bonusResists: auraLookup?.getResistBonus(target), target, events });
      if (res.killed) handleActorDeath({ dead: target, actors, grid, events, pendingRaises, onInstantTeamLoss });
    }
    const anchor = getSpellSplashAnchor(spell.kind, caster.x, caster.y, frontEnemy.x, caster.team);
    events.emit({ type: 'splash_impact', x: anchor.x, y: anchor.y, color: 0xff6e24, radius: 68, vfxId: spellVfx, team: caster.team });
    if (spellVfx === 'FX_ARMAGEDONSTAFF_01') {
      const offX = caster.team === 'player' ? 70 : -70;
      events.emit({ type: 'vfx_play', vfxId: 'FX_ARMAGEDONSTAFF_02', x: frontEnemy.x + offX, y: anchor.y + 17, team: caster.team });
    }
  }

  events.emit({ type: 'spell_cast', casterId: caster.id, team: caster.team, label: spell.label, damageType: dmgType, weaponId: caster.loadout.weaponId, x: caster.x, y: caster.y });
}

function pickFrontmostEnemy(casterTeam: Team, enemies: GridActor[]): GridActor {
  return enemies.reduce((best, cur) => (casterTeam === 'player' ? (cur.col < best.col ? cur : best) : cur.col > best.col ? cur : best));
}

function damageTypeToVisual(dt: DamageType): 'arrow' | 'fire' | 'ice' | 'thunder' | 'dark' | 'holy' | 'poison' | 'boulder' {
  if (dt === 'fire' || dt === 'ice' || dt === 'thunder' || dt === 'dark' || dt === 'holy' || dt === 'poison') return dt;
  return 'fire';
}
