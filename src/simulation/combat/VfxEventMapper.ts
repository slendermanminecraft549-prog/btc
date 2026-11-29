import type {
  ArtilleryVisual,
  DamageType,
  ProjectileVisual,
  SpellKind,
  Team,
  TimedEffectSpec,
  UnitLoadout,
} from '../../shared/types';
import { CASE_H, GRID_ORIGIN_Y } from '../units/GridActor';

export function isSpecialElementDamage(dt: DamageType): boolean {
  return dt !== 'slash' && dt !== 'blunt' && dt !== 'pierce';
}

export function getArtilleryProjectileVisual(artilleryVisual: ArtilleryVisual | null): ProjectileVisual {
  if (artilleryVisual === 'ballista') return 'balista';
  if (artilleryVisual === 'cannon' || artilleryVisual === 'plague_cannon' || artilleryVisual === 'rusty_cannon') {
    return 'cannon';
  }
  if (artilleryVisual === 'catapult' || artilleryVisual === 'undead_catapult' || artilleryVisual === 'auto_catapult') {
    return 'catapult';
  }
  return 'boulder';
}

export function getProjectileImpactVfx(visual: ProjectileVisual, splashRows: number): string | undefined {
  if (visual === 'arrow') return undefined;
  if (visual === 'balista') return 'FX_BALISTAARROW_EXPLODE';
  if (visual === 'cannon') return 'FX_CANONBALL_EXPLODE';
  if (visual === 'catapult' || visual === 'boulder') {
    return splashRows >= 2 ? 'FX_9CASESEXPLOSION' : 'FX_CANONBALL_EXPLODE';
  }
  if (visual === 'fire') return 'FX_FIREBALL_EXPLODE';
  if (visual === 'ice') return 'FX_ICEBALL_EXPLODE';
  if (visual === 'thunder') return 'FX_LIGHTNINGBALL';
  if (visual === 'dark') return 'FX_DARKBALL_EXPLODE';
  if (visual === 'holy') return 'FX_HOLYBALL_EXPLODE';
  if (visual === 'poison') return 'FX_POISONBALL_EXPLODE';
  return undefined;
}

const SPELL_VFX_BY_WEAPON: Record<string, string> = {
  wpn_armagedonstaff: 'FX_ARMAGEDONSTAFF_01',
  wpn_solarstaff: 'FX_SOLARSTAFF',
  wpn_inferno_staff: 'FX_FIREBLASTSTAFF',
  wpn_fireblaststaff: 'FX_FIREBLASTSTAFF',
  wpn_blazingstaff: 'FX_BLAZING_MELEEAOE',
  wpn_ice_staff: 'FX_ICESTORMSTAFF',
  wpn_seakingstaff: 'FX_ICESTORMSTAFF',
  wpn_frostbitestaff: 'FX_FROSTBITE_MELEEAOE',
  wpn_plague_staff: 'FX_ACIDRAINSTAFF',
  wpn_swampstaff: 'FX_ACIDRAINSTAFF',
  wpn_plaguestaff: 'FX_PLAGUE_MELEEAOE',
  wpn_lightningstaff: 'FX_LIGHTNINGSTAFF',
  wpn_thunder_staff: 'FX_THUNDERSTORM_MELEEAOE',
  wpn_okkorazstaff: 'FX_OKKORAZSTAFF',
  wpn_vasspotanaxstaff: 'FX_VASSPOTANAXSTAFF',
  wpn_xonaxstaff: 'FX_XONAXSTAFF',
  wpn_pyrostaff: 'FX_PYROSTAFF',
  wpn_metastaff: 'FX_META_STAFF_EXPLOSION',
  wpn_holy_staff: 'FX_ANGELIC_BUFF',
  wpn_lifestaff: 'FX_ANGELIC_BUFF',
  wpn_coralstaff: 'FX_ANGELIC_BUFF',
  wpn_demonicstaff: 'FX_DEMONIC_BUFF',
  wpn_evilstaff: 'FX_DEMONIC_BUFF',
  wpn_orythstaff: 'FX_DARKBALL_EXPLODE',
  wpn_deathstaff: 'FX_DARKBALL_EXPLODE',
};

export function getSpellVfxId(
  weaponId: string | null,
  spellKind: SpellKind | undefined,
  damageType: DamageType,
): string {
  if (weaponId && SPELL_VFX_BY_WEAPON[weaponId]) return SPELL_VFX_BY_WEAPON[weaponId];
  if (spellKind === 'heal_squad_def' || spellKind === 'heal_squad_single' || spellKind === 'heal_all_non_undead_single') {
    return 'FX_ANGELIC_BUFF';
  }
  if (spellKind === 'buff_squad_atk_single' || spellKind === 'morph_demon' || spellKind === 'morph_squad_demon') {
    return 'FX_DEMONIC_BUFF';
  }
  if (damageType === 'ice') return 'FX_ICESTORMSTAFF';
  if (damageType === 'poison') return 'FX_ACIDRAINSTAFF';
  if (damageType === 'thunder') return 'FX_LIGHTNINGSTAFF';
  if (damageType === 'dark') return 'FX_DARKBALL_EXPLODE';
  if (damageType === 'holy') return 'FX_HOLYBALL_EXPLODE';
  if (damageType === 'explosion') return 'FX_9CASESEXPLOSION';
  return 'FX_FIREBLASTSTAFF';
}

export function getWeaponTriggerVfxId(
  weaponId: string | null,
  artilleryVisual: ArtilleryVisual | null,
): string | undefined {
  if (artilleryVisual === 'giant_flamer') return 'FX_GIANTFLAMER';
  if (artilleryVisual === 'steam_behemoth') return 'FX_STEAM_BEHEMOT';
  if (!weaponId) return undefined;
  if (weaponId === 'wpn_flamethrower') return 'FX_FLAMETHROWER';
  if (weaponId === 'wpn_pyroblade') return 'FX_PYROBLADE';
  if (weaponId === 'wpn_frostaxe') return 'FX_FROSTAXE';
  if (weaponId === 'wpn_thunder_lance') return 'FX_BOLTHAMMER';
  if (weaponId === 'wpn_plaguespike') return 'FX_PLAGUESPIKE';
  if (weaponId === 'wpn_okkorazhammer') return 'FX_LIGHTNINGBALL_EXPLODETHUNDER';
  return undefined;
}

export function getTimedEffectVfxId(kind: TimedEffectSpec['kind']): string | undefined {
  if (kind === 'zamaroth_sword') return 'FX_ZAMAROTHSWORD';
  if (kind === 'army_gain_def') return 'FX_IMRAHILMACE';
  if (kind === 'all_fire_dmg') return 'FX_AZARTIUSAXE';
  return undefined;
}

export function getDeathExplodeVfxId(
  explodeRadius: number,
  damageType: DamageType,
  loadout: UnitLoadout,
): string {
  if (explodeRadius >= 2) return 'FX_25CASESEXPLOSION';
  if (loadout.specialId?.includes('untmori') || loadout.armorId?.includes('untmori')) {
    return 'FX_UNTMORI_EXPLODE';
  }
  if (damageType === 'dark') return 'FX_NATAOBETH_EXPLOSION';
  return 'FX_9CASESEXPLOSION';
}

export function getSpellSplashAnchor(
  kind: SpellKind,
  casterX: number,
  casterY: number,
  frontEnemyX: number,
  _team: Team,
): { x: number; y: number } {
  if (kind === 'all_units') return { x: 0, y: 0 };
  if (kind === 'full_line') return { x: casterX, y: casterY };
  if (kind === 'melee') return { x: frontEnemyX, y: GRID_ORIGIN_Y + CASE_H * 0.5 };
  return { x: frontEnemyX, y: GRID_ORIGIN_Y + CASE_H * 3 };
}
