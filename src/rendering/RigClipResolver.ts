import { getEquipment } from '../data/itemsExtra.data';
import type { ArtilleryVisual, GridActorSnapshot, UnitLoadout } from '../shared/types';
import { sanitizeLoadout } from '../simulation/units/EquipmentStats';

export type RigAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'attack'
  | 'walk_attack'
  | 'dash_attack'
  | 'aim'
  | 'walk_aim'
  | 'reload'
  | 'walk_reload'
  | 'gather_magic'
  | 'walk_gather_magic'
  | 'cast'
  | 'walk_cast'
  | 'die';

export function getRigAnimFps(rigAnim: RigAnimState): number {
  if (
    rigAnim === 'attack' || rigAnim === 'walk_attack' || rigAnim === 'dash_attack' ||
    rigAnim === 'cast' || rigAnim === 'walk_cast'
  ) {
    return 14;
  }
  if (rigAnim === 'run') return 13;
  if (
    rigAnim === 'walk' || rigAnim === 'walk_aim' ||
    rigAnim === 'walk_reload' || rigAnim === 'walk_gather_magic'
  ) {
    return 10;
  }
  return 6;
}

export function resolveActorAnimState(
  actor: GridActorSnapshot,
  activeAttack?: 'attack' | 'cast' | null,
): RigAnimState {
  if (!actor.alive || actor.state === 'dead') return 'die';
  const moving = actor.movedThisTurn || actor.state === 'move';
  const isCast = activeAttack !== undefined ? activeAttack === 'cast' : actor.state === 'cast';
  const isAttack =
    activeAttack !== undefined
      ? activeAttack === 'attack'
      : actor.state === 'attack' || actor.attackFlash > 0;
  if (isCast) return moving ? 'walk_cast' : 'cast';
  if (isAttack) {
    if (actor.isFast && moving) return 'dash_attack';
    return moving ? 'walk_attack' : 'attack';
  }
  if (actor.isGatheringMagic) return moving ? 'walk_gather_magic' : 'gather_magic';
  if (actor.isReloading) return moving ? 'walk_reload' : 'reload';
  if (actor.isAiming) return moving ? 'walk_aim' : 'aim';
  if (moving) return actor.isFast ? 'run' : 'walk';
  return 'idle';
}

export interface ActorAnimTracker {
  animSeed: number;
  lastAttackSeq: number;
  attackAnimElapsed: number;
  attackAnimKind: 'attack' | 'cast' | null;
}

export function resolveActorAnimFrame(
  actor: GridActorSnapshot,
  tracker: ActorAnimTracker,
  animTime: number,
  dtSec: number,
): { rigAnim: RigAnimState; frameIdx: number } {
  if (actor.attackSeq !== tracker.lastAttackSeq) {
    tracker.lastAttackSeq = actor.attackSeq;
    tracker.attackAnimElapsed = 0;
    tracker.attackAnimKind = actor.state === 'cast' ? 'cast' : 'attack';
  }
  if (tracker.attackAnimElapsed >= 0 && tracker.attackAnimKind) {
    const rigAnim = resolveActorAnimState(actor, tracker.attackAnimKind);
    const attackFrame = Math.floor(tracker.attackAnimElapsed * getRigAnimFps(rigAnim));
    if (attackFrame < 6) {
      tracker.attackAnimElapsed += dtSec;
      return { rigAnim, frameIdx: attackFrame };
    }
    tracker.attackAnimElapsed = -1;
    tracker.attackAnimKind = null;
  }
  const rigAnim = resolveActorAnimState(actor, null);
  const frameIdx = Math.floor(animTime * getRigAnimFps(rigAnim) + tracker.animSeed) % 6;
  return { rigAnim, frameIdx };
}

function resolveMountedClip(
  mount: 'horse' | 'boar',
  weaponKind: string | undefined,
  anim: RigAnimState,
): string {
  if (anim === 'die') return `die_${mount}`;
  if (weaponKind === 'bow') {
    if (anim === 'aim') return `aim_bow_${mount}`;
    if (anim === 'walk_aim') return `walkaim_bow_${mount}`;
    if (anim === 'reload') return `idlereload_bow_${mount}`;
    if (anim === 'walk_reload') return `walkreload_bow_${mount}`;
    if (anim === 'walk_attack' || anim === 'dash_attack') return `walkattack_bow_${mount}`;
    if (anim === 'attack') return `attack_bow_${mount}`;
    if (anim === 'walk' || anim === 'run') return `walk_bow_${mount}`;
    return `idle_bow_${mount}`;
  }
  if (weaponKind === 'musket') {
    if (anim === 'aim') return `aim_musket_${mount}`;
    if (anim === 'walk_aim') return `walkaim_musket_${mount}`;
    if (anim === 'reload') return `idlereload_musket_${mount}`;
    if (anim === 'walk_reload') return `walkreload_musket_${mount}`;
    if (anim === 'walk_attack' || anim === 'dash_attack') return `walkattack_musket_${mount}`;
    if (anim === 'attack') return `attack_musket_${mount}`;
  } else if (weaponKind === 'pistol') {
    if (anim === 'walk_attack' || anim === 'dash_attack') return `walkattack_pistol_${mount}`;
    if (anim === 'attack') return `attack_pistol_${mount}`;
  } else if (weaponKind === 'staff') {
    if (anim === 'gather_magic') return `idle_gathermagic_${mount}`;
    if (anim === 'walk_gather_magic') return `walk_gathermagic_${mount}`;
    if (anim === 'cast' || anim === 'attack') return `attackidle_magic_${mount}`;
    if (anim === 'walk_cast' || anim === 'walk_attack' || anim === 'dash_attack') return `attackwalk_magic_${mount}`;
  } else if (weaponKind === 'spear') {
    if (anim === 'walk_attack' || anim === 'dash_attack') return `walkattack_spear_${mount}`;
    if (anim === 'attack') return `attack_spear_${mount}`;
  } else if (weaponKind === 'two_hand' || weaponKind === 'flag') {
    if (anim === 'walk_attack' || anim === 'dash_attack') return `walkattack_2hand_${mount}`;
    if (anim === 'attack') return `attack_2hand_${mount}`;
  } else {
    if (anim === 'walk_attack' || anim === 'dash_attack') return `walkattack_1hand_${mount}`;
    if (anim === 'attack') return `attack_${mount}`;
  }
  const moving = anim === 'walk' || anim === 'run' || anim === 'walk_reload' || anim === 'walk_aim' || anim === 'walk_gather_magic';
  return moving ? `walk_${mount}` : `idle_${mount}`;
}

export function resolveRigClipName(loadout: UnitLoadout, anim: RigAnimState, variant: 0 | 1 | 2 = 0): string {
  const clean = sanitizeLoadout(loadout);
  const wpn = getEquipment(clean.weaponId);
  const spc = getEquipment(clean.specialId);

  if (spc?.mountVisual === 'horse' || spc?.mountVisual === 'boar') {
    return resolveMountedClip(spc.mountVisual, wpn?.weaponKind, anim);
  }
  if (anim === 'die') return 'die';
  const varSfx = variant === 1 ? '_02' : variant === 2 ? '_03' : '';
  const wk = wpn?.weaponKind;

  if (wk === 'bow') {
    if (anim === 'aim') return 'aim_bow';
    if (anim === 'walk_aim') return 'walkaim_bow';
    if (anim === 'reload') return 'idlereload_bow';
    if (anim === 'walk_reload') return 'walkreload_bow';
    if (anim === 'walk_attack' || anim === 'dash_attack') return 'walkattack_bow';
    if (anim === 'attack') return 'attack_bow';
    if (anim === 'run') return 'run_bow';
    return anim === 'walk' ? 'walk_bow' : 'idle_bow';
  }
  if (wk === 'musket') {
    if (anim === 'aim') return 'aim_musket';
    if (anim === 'walk_aim') return 'walkaim_musket';
    if (anim === 'reload') return 'idlereload_musket';
    if (anim === 'walk_reload') return 'walkreload_musket';
    if (anim === 'walk_attack' || anim === 'dash_attack') return 'walkattack_musket';
    if (anim === 'attack') return `attack_musket${varSfx}`;
    if (anim === 'run') return 'run_musket';
    return anim === 'walk' ? 'walk_musket' : 'idle_musket';
  }
  if (wk === 'pistol') {
    if (anim === 'walk_attack' || anim === 'dash_attack') return 'walkattack_pistol';
    if (anim === 'attack') return `attack_pistol${varSfx}`;
    if (anim === 'run') return 'run_1hand';
    return anim === 'walk' || anim === 'walk_reload' || anim === 'walk_aim' ? 'walk_1hand' : 'idle_1hand';
  }
  if (wk === 'staff') {
    if (anim === 'gather_magic') return 'idle_gathermagic';
    if (anim === 'walk_gather_magic') return 'walk_gathermagic';
    if (anim === 'cast' || anim === 'walk_cast' || anim === 'attack' || anim === 'walk_attack' || anim === 'dash_attack') {
      return 'attack_magic';
    }
    return anim === 'walk' || anim === 'run' ? 'walk_2hand' : 'idle_2hand';
  }
  if (wk === 'spear') {
    if (anim === 'dash_attack') return 'dashattack_spear';
    if (anim === 'walk_attack') return 'walkattack_spear';
    if (anim === 'attack') return `attack_spear${varSfx}`;
    if (anim === 'run') return 'run_spear';
    return anim === 'walk' ? 'walk_spear' : 'idle_spear';
  }
  if (wk === 'two_hand' || wk === 'flag') {
    if (anim === 'dash_attack') return 'dashattack_2hand';
    if (anim === 'walk_attack') return 'walkattack_2hand';
    if (anim === 'attack') return `attack_2hand${varSfx}`;
    if (anim === 'run') return 'run_2hand';
    return anim === 'walk' ? 'walk_2hand' : 'idle_2hand';
  }
  if (anim === 'dash_attack') return 'dashattack_1hand';
  if (anim === 'walk_attack') return 'walkattack_1hand';
  if (anim === 'attack') return `attack_1hand${varSfx}`;
  if (anim === 'run') return 'run_1hand';
  return anim === 'walk' ? 'walk_1hand' : 'idle_1hand';
}

const SIEGE_SUFFIX_MAP: Record<ArtilleryVisual, string> = {
  ballista: 'BALISTA',
  catapult: 'CATAPULT',
  cannon: 'CANNON',
  undead_catapult: 'UNDEADCATAPULT',
  steam_chariot: 'STEAMCHARIOT',
  plague_cannon: 'PLAGUECANNON',
  giant_flamer: 'GIANTFLAMER',
  steam_behemoth: 'STEAMBEHEMOTH',
  auto_catapult: 'AUTOCATAPULT',
  rusty_cannon: 'RUSTYCANNON',
};

export function resolveSiegeClipName(artillery: ArtilleryVisual, anim: RigAnimState): string {
  const sfx = SIEGE_SUFFIX_MAP[artillery] ?? 'CATAPULT';
  if (anim === 'die') return `DIE_${sfx}`;
  if (sfx === 'STEAMCHARIOT') {
    const isMoving = anim === 'walk' || anim === 'run' || anim === 'walk_attack' || anim === 'dash_attack';
    return isMoving ? 'WALK_STEAMCHARIOT' : 'IDLE_STEAMCHARIOT';
  }
  if (anim === 'walk_attack' || anim === 'dash_attack') return `WALKATTACK_${sfx}`;
  if (anim === 'attack' || anim === 'cast' || anim === 'walk_cast') return `ATTACK_${sfx}`;
  if (sfx !== 'STEAMBEHEMOTH') {
    if (anim === 'walk_reload' || anim === 'walk_aim') return `WALKRELOAD_${sfx}`;
    if (anim === 'reload' || anim === 'aim') return `RELOAD_${sfx}`;
  }
  if (anim === 'walk' || anim === 'run' || anim === 'walk_reload' || anim === 'walk_aim' || anim === 'walk_gather_magic') {
    return `WALK_${sfx}`;
  }
  return `IDLE_${sfx}`;
}
