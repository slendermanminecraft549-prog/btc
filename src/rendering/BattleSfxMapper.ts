import { getEquipment } from '../data/itemsExtra.data';
import type { ArtilleryVisual, DamageType, GridActorSnapshot, ProjectileVisual, WeaponKind } from '../shared/types';
import type { SfxKey } from './AudioManager';

const SPELL_SFX_BY_WEAPON: Record<string, SfxKey> = {
  wpn_armagedonstaff: 'SFX_ARMAGEDDONSTAFF',
  wpn_solarstaff: 'SFX_SOLARSTAFF',
  wpn_inferno_staff: 'SFX_FIREBLASTSTAFF',
  wpn_fireblaststaff: 'SFX_FIREBLASTSTAFF',
  wpn_blazingstaff: 'SFX_BLAZINGSTAFF',
  wpn_ice_staff: 'SFX_ICESTORM',
  wpn_seakingstaff: 'SFX_ICESTORM',
  wpn_frostbitestaff: 'SFX_FROSTBITESTAFF',
  wpn_plague_staff: 'SFX_ACIDRAINSTAFF',
  wpn_swampstaff: 'SFX_ACIDRAINSTAFF',
  wpn_plaguestaff: 'SFX_ACIDRAINSTAFF',
  wpn_lightningstaff: 'SFX_LIGHTNINGSTAFF',
  wpn_thunder_staff: 'SFX_THUNDERSTORMSTAFF',
  wpn_okkorazstaff: 'SFX_OKKORAZ',
  wpn_vasspotanaxstaff: 'SFX_VASSPOTANAXSTAFF',
  wpn_xonaxstaff: 'SFX_XONAXSTAFF',
  wpn_yasurstaff: 'SFX_YASURSTAFF',
  wpn_pyrostaff: 'SFX_PYROBLADE',
  wpn_metastaff: 'SFX_ARMAGEDDONSTAFF',
  wpn_holy_staff: 'SFX_HOLYBALL',
  wpn_lifestaff: 'SFX_HOLYBALL',
  wpn_coralstaff: 'SFX_HOLYBALL',
  wpn_demonicstaff: 'SFX_DARK',
  wpn_evilstaff: 'SFX_DARK',
  wpn_orythstaff: 'SFX_DARK',
  wpn_deathstaff: 'SFX_DARK',
};

const VFX_SFX_MAP: Record<string, SfxKey> = {
  FX_ACIDRAINSTAFF: 'SFX_ACIDRAINSTAFF',
  FX_ARMAGEDONSTAFF_01: 'SFX_ARMAGEDDONSTAFF',
  FX_AZARTIUSAXE: 'SFX_AZARATIUSAXE',
  FX_BLAZING_MELEEAOE: 'SFX_BLAZINGSTAFF',
  FX_BOLTHAMMER: 'SFX_BOLTHAMMER',
  FX_FROSTAXE: 'SFX_FROSTAXE',
  FX_FROSTBITE_MELEEAOE: 'SFX_FROSTBITESTAFF',
  FX_ICESTORMSTAFF: 'SFX_ICESTORM',
  FX_IMRAHILMACE: 'SFX_IMARAIL',
  FX_LIGHTNINGSTAFF: 'SFX_LIGHTNINGSTAFF',
  FX_LIGHTNINGBALL_EXPLODETHUNDER: 'SFX_OKKORAZ',
  FX_OKKORAZSTAFF: 'SFX_OKKORAZ',
  FX_PLAGUESPIKE: 'SFX_PLAGUESPIKE',
  FX_PLAGUE_MELEEAOE: 'SFX_ACIDRAINSTAFF',
  FX_PYROBLADE: 'SFX_PYROBLADE',
  FX_PYROSTAFF: 'SFX_PYROBLADE',
  FX_SOLARSTAFF: 'SFX_SOLARSTAFF',
  FX_THUNDERSTORM_MELEEAOE: 'SFX_THUNDERSTORMSTAFF',
  FX_UNTMORI_EXPLODE: 'SFX_UNTMORI',
  FX_VASSPOTANAXSTAFF: 'SFX_VASSPOTANAXSTAFF',
  FX_XONAXSTAFF: 'SFX_XONAXSTAFF',
  FX_ZAMAROTHSWORD: 'SFX_ZAMAROTH',
  FX_GIANTFLAMER: 'SFX_GIANTFLAMER',
  FX_STEAM_BEHEMOT: 'SFX_BEHEMOTHATTACK',
  FX_FLAMETHROWER: 'SFX_GIANTFLAMER',
  FX_25CASESEXPLOSION: 'SFX_KAMIKAZE_EXPLOSION',
  FX_9CASESEXPLOSION: 'SFX_KAMIKAZE_EXPLOSION',
  FX_NATAOBETH_EXPLOSION: 'SFX_KAMIKAZE_EXPLOSION',
};

export function getRangedFireSfx(params: {
  weaponKind?: WeaponKind | null;
  artilleryVisual?: ArtilleryVisual | null;
  projectileVisual?: ProjectileVisual;
}): SfxKey {
  const { artilleryVisual, weaponKind, projectileVisual } = params;
  if (artilleryVisual === 'ballista') return 'SFX_BALLISTASHOOT';
  if (artilleryVisual === 'steam_behemoth') return 'SFX_BEHEMOTHATTACK';
  if (artilleryVisual === 'steam_chariot') return 'SFX_STEAMCHARIOTATTACK';
  if (artilleryVisual === 'giant_flamer') return 'SFX_GIANTFLAMER';
  if (artilleryVisual === 'cannon' || artilleryVisual === 'plague_cannon' || artilleryVisual === 'rusty_cannon') {
    return 'SFX_CANNON';
  }
  if (artilleryVisual === 'catapult' || artilleryVisual === 'undead_catapult' || artilleryVisual === 'auto_catapult') {
    return 'SFX_CATAPULT';
  }
  if (weaponKind === 'pistol') return 'SFX_PISTOL';
  if (weaponKind === 'musket') return 'SFX_MUSKET';
  if (weaponKind === 'bow') return 'SFX_BOW';
  if (projectileVisual && projectileVisual !== 'arrow') {
    if (projectileVisual === 'balista') return 'SFX_BALLISTASHOOT';
    if (projectileVisual === 'cannon') return 'SFX_CANNON';
    if (projectileVisual === 'catapult' || projectileVisual === 'boulder') return 'SFX_CATAPULT';
    return 'SFX_SPELLPROJECTILE';
  }
  return 'SFX_BOW';
}

export function getSpellCastSfx(weaponId?: string | null, damageType?: DamageType): SfxKey {
  if (weaponId === 'wpn_lightningstaff') {
    return Math.random() < 0.5 ? 'SFX_LIGHTNINGSTAFF' : 'SFX_LIGHTNINGSTAFF_2';
  }
  if (weaponId && SPELL_SFX_BY_WEAPON[weaponId]) return SPELL_SFX_BY_WEAPON[weaponId];
  if (damageType === 'ice') return 'SFX_ICESTORM';
  if (damageType === 'poison') return 'SFX_ACIDRAINSTAFF';
  if (damageType === 'thunder') return 'SFX_THUNDERSTORMSTAFF';
  if (damageType === 'dark') return 'SFX_DARK';
  if (damageType === 'holy') return 'SFX_HOLYBALL';
  return 'SFX_FIREBLASTSTAFF';
}

export function getVfxSfx(vfxId?: string): SfxKey | null {
  if (!vfxId) return null;
  if (vfxId === 'FX_LIGHTNINGSTAFF') {
    return Math.random() < 0.5 ? 'SFX_LIGHTNINGSTAFF' : 'SFX_LIGHTNINGSTAFF_2';
  }
  return VFX_SFX_MAP[vfxId] ?? null;
}

export function collectMarchSfx(actors: GridActorSnapshot[]): SfxKey[] {
  let hasHorse = false;
  let hasWarMachine = false;
  let hasBehemoth = false;
  let hasFoot = false;

  for (const a of actors) {
    if (!a.alive) continue;
    const spc = a.loadout.specialId ? getEquipment(a.loadout.specialId) : undefined;
    const crt = getEquipment(a.loadout.creatureId);
    if (spc?.mountVisual === 'horse') {
      hasHorse = true;
    } else if (crt?.artilleryVisual === 'steam_behemoth') {
      hasBehemoth = true;
    } else if (crt?.artilleryVisual) {
      hasWarMachine = true;
    } else {
      hasFoot = true;
    }
  }

  const out: SfxKey[] = [];
  if (hasHorse) out.push('SFX_HORSEWALK');
  if (hasWarMachine) out.push('SFX_WARMACHINEMOVE');
  if (hasBehemoth) out.push('SFX_BEHEMOTHMOVE');
  if (hasFoot || out.length === 0) out.push('SFX_ARMYWALK');
  return out;
}
