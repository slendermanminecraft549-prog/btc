import { getEquipment } from '../../data/itemsExtra.data';
import {
  ALL_DAMAGE_TYPES,
  type AuraSpec,
  type ComputedUnitStats,
  type CreatureRace,
  type DamageType,
  type EquipmentDef,
  type OnDeathSpec,
  type OnKillSpec,
  type OnStartKind,
  type TimedEffectSpec,
  type UnitLoadout,
} from '../../shared/types';

function emptyDamageRecord(): Record<DamageType, number> {
  return {
    slash: 0, blunt: 0, pierce: 0, explosion: 0, fire: 0,
    ice: 0, poison: 0, thunder: 0, dark: 0, holy: 0,
  };
}

export function actorMatchesRace(
  race: CreatureRace,
  alsoHuman: boolean,
  isArtillery: boolean,
  filter?: CreatureRace,
): boolean {
  if (!filter) return true;
  if (isArtillery) return false;
  if (race === 'all') return true;
  if (race === filter) return true;
  if (filter === 'human' && alsoHuman) return true;
  return false;
}

export function sanitizeLoadout(loadout: UnitLoadout): UnitLoadout {
  const creature = getEquipment(loadout.creatureId);
  if (creature?.locksAllOthers) {
    return {
      creatureId: loadout.creatureId,
      weaponId: null,
      shieldId: null,
      armorId: null,
      specialId: null,
    };
  }
  const weapon = getEquipment(loadout.weaponId);
  if (weapon?.locksAllOthers) {
    return {
      creatureId: loadout.creatureId,
      weaponId: loadout.weaponId,
      shieldId: null,
      armorId: null,
      specialId: null,
    };
  }
  return {
    creatureId: loadout.creatureId,
    weaponId: loadout.weaponId,
    shieldId: weapon?.locksShield ? null : loadout.shieldId,
    armorId: loadout.armorId,
    specialId: loadout.specialId,
  };
}

export function getEquippedItems(loadout: UnitLoadout): EquipmentDef[] {
  const clean = sanitizeLoadout(loadout);
  const ids = [clean.creatureId, clean.weaponId, clean.shieldId, clean.armorId, clean.specialId];
  const result: EquipmentDef[] = [];
  for (const id of ids) {
    const def = getEquipment(id);
    if (def) result.push(def);
  }
  return result;
}

export function computeUnitStats(loadout: UnitLoadout): ComputedUnitStats {
  const rawItems = getEquippedItems(loadout);
  const siegeItem = rawItems.find((it) => it.locksAllOthers && it.weaponKind === 'artillery');
  const items = siegeItem ? [siegeItem] : rawItems;
  const creatureItem = items.find((it) => it.slot === 'creature') ?? rawItems[0];

  const attacks = emptyDamageRecord();
  const resists = emptyDamageRecord();
  const auras: AuraSpec[] = [];
  const onStarts: OnStartKind[] = [];
  const timedEffects: TimedEffectSpec[] = [];
  const onKillEffects: OnKillSpec[] = [];
  const onDeathEffects: OnDeathSpec[] = [];

  const isArtillery = Boolean(siegeItem) || items.some((it) => it.weaponKind === 'artillery');
  const race: CreatureRace = creatureItem?.race ?? 'human';
  const alsoHuman = Boolean(creatureItem?.alsoHuman);
  const isMythic = items.some((it) => Boolean(it.isMythic));

  let pointValue = 0;
  let maxDef = 0;
  let rangeCases = 1;
  let reloadTimeSec = 0;
  let rawCastTime = 0;
  let castReduction = 0;
  let selfCastModSec = 0;
  let selfReloadModSec = 0;
  let caseWidth = 1;
  let caseHeight = 1;
  let splashCols = 0;
  let splashRows = 0;
  let meleeSplash = false;
  let pierceBehindCases = 0;
  let selfDestructOnFire = false;
  let selfRecoilDmg = 0;
  let onKillDefBonus = 0;
  let onKillSquadDefBonus = 0;
  let onAttackTrigger: ComputedUnitStats['onAttackTrigger'] = null;
  let timedSelfDestructSec = 0;
  let regenDefPer10Sec = 0;
  let weaponKind: ComputedUnitStats['weaponKind'] = null;
  let artilleryVisual: ComputedUnitStats['artilleryVisual'] = null;
  let spell: ComputedUnitStats['spell'] = null;
  let mountVisual: ComputedUnitStats['mountVisual'] = null;

  for (const item of items) {
    pointValue += item.pointValue;
    maxDef += item.defBonus;
    if (item.attacks) {
      for (const dt of ALL_DAMAGE_TYPES) attacks[dt] += item.attacks[dt] ?? 0;
    }
    if (item.resists) {
      for (const dt of ALL_DAMAGE_TYPES) resists[dt] += item.resists[dt] ?? 0;
    }
    if (item.caseWidth) caseWidth = Math.max(caseWidth, item.caseWidth);
    if (item.caseHeight) caseHeight = Math.max(caseHeight, item.caseHeight);
    if (item.artilleryVisual) artilleryVisual = item.artilleryVisual;

    if (item.slot === 'weapon' || item.weaponKind === 'artillery') {
      weaponKind = item.weaponKind ?? weaponKind;
      if (item.rangeCases !== undefined) rangeCases = item.rangeCases;
      if (item.reloadTimeSec !== undefined) reloadTimeSec = item.reloadTimeSec;
      if (item.castingTimeSec !== undefined) rawCastTime = item.castingTimeSec;
      if (item.splashCols) splashCols = item.splashCols;
      if (item.splashRows) splashRows = item.splashRows;
      if (item.meleeSplash) meleeSplash = true;
      if (item.pierceBehindCases) pierceBehindCases = item.pierceBehindCases;
      if (item.selfDestructOnFire) selfDestructOnFire = true;
      if (item.selfRecoilDmg) selfRecoilDmg += item.selfRecoilDmg;
      if (item.onAttackTrigger) onAttackTrigger = item.onAttackTrigger;
      if (item.spell) spell = item.spell;
    }

    if (item.onKillDefBonus) onKillDefBonus += item.onKillDefBonus;
    if (item.onKillSquadDefBonus) onKillSquadDefBonus += item.onKillSquadDefBonus;
    if (item.onStart) onStarts.push(item.onStart);
    if (item.timedEffects) timedEffects.push(...item.timedEffects);
    if (item.onKillEffect) onKillEffects.push(item.onKillEffect);
    if (item.onDeathEffect) onDeathEffects.push(item.onDeathEffect);
    if (item.timedSelfDestructSec) timedSelfDestructSec = Math.max(timedSelfDestructSec, item.timedSelfDestructSec);
    if (item.regenDefPer10Sec) regenDefPer10Sec += item.regenDefPer10Sec;
    if (item.castTimeReductionSec) castReduction += item.castTimeReductionSec;
    if (item.mountVisual) mountVisual = item.mountVisual;

    const itemAuras = item.auras ?? (item.aura ? [item.aura] : []);
    for (const aura of itemAuras) {
      if (aura.target === 'self') {
        if (actorMatchesRace(race, alsoHuman, isArtillery, aura.raceFilter)) {
          if (aura.defBonus) maxDef += aura.defBonus;
          if (aura.atkType && aura.atkBonus) attacks[aura.atkType] += aura.atkBonus;
          if (aura.attacks) {
            for (const dt of ALL_DAMAGE_TYPES) attacks[dt] += aura.attacks[dt] ?? 0;
          }
          if (aura.resists) {
            for (const dt of ALL_DAMAGE_TYPES) resists[dt] += aura.resists[dt] ?? 0;
          }
          if (aura.castTimeModSec) selfCastModSec += aura.castTimeModSec;
          if (aura.reloadTimeModSec) selfReloadModSec += aura.reloadTimeModSec;
        }
      } else {
        auras.push(aura);
      }
    }
  }

  const rawCasterSec = rawCastTime > 0 ? rawCastTime - castReduction + selfCastModSec : 0;
  const rawReloadSec = reloadTimeSec > 0 ? reloadTimeSec + selfReloadModSec : 0;
  const castingTimeSec = rawCastTime > 0 ? Math.max(2, rawCasterSec) : 0;
  const finalReloadSec = reloadTimeSec > 0 ? Math.max(2, rawReloadSec) : 0;
  const isCaster = weaponKind === 'staff' && spell !== null;
  const isRanged =
    weaponKind === 'bow' ||
    weaponKind === 'pistol' ||
    weaponKind === 'musket' ||
    (isArtillery && finalReloadSec > 0);

  return {
    pointValue: Math.max(0, pointValue),
    maxDef: Math.max(1, maxDef),
    attacks,
    resists,
    rangeCases: Math.max(1, rangeCases),
    reloadTimeSec: finalReloadSec,
    castingTimeSec,
    unclampedChargeSec: isCaster ? rawCasterSec : isRanged ? rawReloadSec : undefined,
    caseWidth,
    caseHeight,
    splashCols,
    splashRows,
    meleeSplash,
    pierceBehindCases,
    selfDestructOnFire,
    selfRecoilDmg,
    race,
    alsoHuman,
    isMythic,
    onKillDefBonus,
    onKillSquadDefBonus,
    onAttackTrigger,
    onStarts,
    timedEffects,
    onKillEffects,
    onDeathEffects,
    timedSelfDestructSec,
    regenDefPer10Sec,
    weaponKind,
    isRanged,
    isCaster,
    isArtillery,
    artilleryVisual,
    spell,
    auras,
    mountVisual,
  };
}

export function formatPrimaryAttackSummary(stats: ComputedUnitStats): string {
  const parts: string[] = [];
  for (const dt of ALL_DAMAGE_TYPES) {
    if (stats.attacks[dt] > 0) parts.push(`${stats.attacks[dt]} ${dt.toUpperCase()}`);
  }
  return parts.length > 0 ? parts.join(' + ') : '0.5 CHIP';
}
