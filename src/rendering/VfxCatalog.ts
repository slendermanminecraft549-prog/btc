import type { ProjectileVisual, Team } from '../shared/types';

export const ALL_57_FX_NAMES: readonly string[] = [
  'FX_25CASESEXPLOSION',
  'FX_9CASESEXPLOSION',
  'FX_ACIDRAINSTAFF',
  'FX_ANGELIC_BUFF',
  'FX_ARMAGEDONSTAFF_01',
  'FX_ARMAGEDONSTAFF_02',
  'FX_AZARTIUSAXE',
  'FX_BACKBOOSTER',
  'FX_BALISTAARROW',
  'FX_BALISTAARROW_EXPLODE',
  'FX_BLAZING_MELEEAOE',
  'FX_BOLTHAMMER',
  'FX_CANONBALL',
  'FX_CANONBALL_EXPLODE',
  'FX_CATAPULTBALL',
  'FX_DARKBALL',
  'FX_DARKBALL_EXPLODE',
  'FX_DEMONIC_BUFF',
  'FX_FIREBALL',
  'FX_FIREBALL_EXPLODE',
  'FX_FIREBLASTSTAFF',
  'FX_FLAMETHROWER',
  'FX_FLOATINGTEXT',
  'FX_FROSTAXE',
  'FX_FROSTBITE_MELEEAOE',
  'FX_GIANTFLAMER',
  'FX_GRAFITI',
  'FX_HITED',
  'FX_HITED_SPECIAL',
  'FX_HOLYBALL',
  'FX_HOLYBALL_EXPLODE',
  'FX_ICEBALL',
  'FX_ICEBALL_EXPLODE',
  'FX_ICESTORMSTAFF',
  'FX_IMRAHILMACE',
  'FX_LARVA',
  'FX_LIGHTNINGBALL',
  'FX_LIGHTNINGBALL_EXPLODE',
  'FX_LIGHTNINGBALL_EXPLODETHUNDER',
  'FX_LIGHTNINGSTAFF',
  'FX_META_STAFF_EXPLOSION',
  'FX_NATAOBETH_EXPLOSION',
  'FX_OKKORAZSTAFF',
  'FX_PLAGUESPIKE',
  'FX_PLAGUE_MELEEAOE',
  'FX_POISONBALL',
  'FX_POISONBALL_EXPLODE',
  'FX_PYROBLADE',
  'FX_PYROSTAFF',
  'FX_SOLARSTAFF',
  'FX_SPARK',
  'FX_STEAM_BEHEMOT',
  'FX_THUNDERSTORM_MELEEAOE',
  'FX_UNTMORI_EXPLODE',
  'FX_VASSPOTANAXSTAFF',
  'FX_XONAXSTAFF',
  'FX_ZAMAROTHSWORD',
];

export interface ProjectileVfxConfig {
  fxName: string;
  rotateAlongVelocity: boolean;
  scale: number;
}

export const PROJECTILE_VFX_MAP: Record<Exclude<ProjectileVisual, 'arrow'>, ProjectileVfxConfig> = {
  balista: { fxName: 'FX_BALISTAARROW', rotateAlongVelocity: true, scale: 0.46 },
  cannon: { fxName: 'FX_CANONBALL', rotateAlongVelocity: false, scale: 0.45 },
  catapult: { fxName: 'FX_CATAPULTBALL', rotateAlongVelocity: false, scale: 0.48 },
  boulder: { fxName: 'FX_CATAPULTBALL', rotateAlongVelocity: false, scale: 0.48 },
  fire: { fxName: 'FX_FIREBALL', rotateAlongVelocity: true, scale: 0.44 },
  ice: { fxName: 'FX_ICEBALL', rotateAlongVelocity: true, scale: 0.44 },
  thunder: { fxName: 'FX_SPARK', rotateAlongVelocity: false, scale: 0.55 },
  dark: { fxName: 'FX_DARKBALL', rotateAlongVelocity: true, scale: 0.44 },
  holy: { fxName: 'FX_HOLYBALL', rotateAlongVelocity: true, scale: 0.44 },
  poison: { fxName: 'FX_POISONBALL', rotateAlongVelocity: true, scale: 0.44 },
};

export type VfxAnchorMode = 'world' | 'stage' | 'fullscreen' | 'sky' | 'beam';

export interface VfxDisplayConfig {
  swfScale: number;
  anchorMode: VfxAnchorMode;
}

const STAGE_FX = new Set([
  'FX_SOLARSTAFF',
  'FX_XONAXSTAFF',
  'FX_VASSPOTANAXSTAFF',
  'FX_AZARTIUSAXE',
]);

const FULLSCREEN_FX = new Set(['FX_UNTMORI_EXPLODE']);

const SKY_FX = new Set([
  'FX_LIGHTNINGBALL',
  'FX_LIGHTNINGBALL_EXPLODE',
  'FX_BOLTHAMMER',
  'FX_FIREBLASTSTAFF',
  'FX_ICESTORMSTAFF',
  'FX_ACIDRAINSTAFF',
  'FX_LIGHTNINGSTAFF',
  'FX_META_STAFF_EXPLOSION',
  'FX_ARMAGEDONSTAFF_01',
  'FX_ARMAGEDONSTAFF_02',
  'FX_THUNDERSTORM_MELEEAOE',
]);

const BEAM_FX = new Set(['FX_OKKORAZSTAFF', 'FX_PYROSTAFF']);

const VFX_SCALE_OVERRIDES: Record<string, number> = {
  FX_HITED: 0.52,
  FX_HITED_SPECIAL: 0.52,
  FX_ANGELIC_BUFF: 0.78,
  FX_DEMONIC_BUFF: 0.78,
  FX_LARVA: 0.52,
  FX_LIGHTNINGBALL: 0.85,
  FX_LIGHTNINGBALL_EXPLODE: 0.85,
  FX_BOLTHAMMER: 0.85,
  FX_FLAMETHROWER: 0.65,
  FX_GIANTFLAMER: 0.65,
  FX_9CASESEXPLOSION: 0.54,
  FX_NATAOBETH_EXPLOSION: 0.54,
  FX_25CASESEXPLOSION: 0.65,
  FX_UNTMORI_EXPLODE: 1.0,
  FX_FIREBLASTSTAFF: 0.88,
  FX_ICESTORMSTAFF: 0.88,
  FX_ACIDRAINSTAFF: 0.88,
  FX_LIGHTNINGSTAFF: 0.88,
  FX_META_STAFF_EXPLOSION: 0.88,
  FX_ARMAGEDONSTAFF_01: 0.86,
  FX_ARMAGEDONSTAFF_02: 0.86,
  FX_BLAZING_MELEEAOE: 0.72,
  FX_FROSTBITE_MELEEAOE: 0.72,
  FX_PLAGUE_MELEEAOE: 0.72,
  FX_THUNDERSTORM_MELEEAOE: 0.86,
  FX_OKKORAZSTAFF: 0.90,
  FX_PYROSTAFF: 0.90,
};

export function getVfxDisplayConfig(fxName: string): VfxDisplayConfig {
  if (STAGE_FX.has(fxName)) return { swfScale: 1.0, anchorMode: 'stage' };
  if (FULLSCREEN_FX.has(fxName)) return { swfScale: 1.0, anchorMode: 'fullscreen' };
  if (SKY_FX.has(fxName)) return { swfScale: VFX_SCALE_OVERRIDES[fxName] ?? 0.86, anchorMode: 'sky' };
  if (BEAM_FX.has(fxName)) return { swfScale: VFX_SCALE_OVERRIDES[fxName] ?? 0.90, anchorMode: 'beam' };
  return { swfScale: VFX_SCALE_OVERRIDES[fxName] ?? 0.50, anchorMode: 'world' };
}

export function computeVfxPlacement(params: {
  fxName: string;
  box: [number, number, number, number];
  x: number;
  y: number;
  team?: Team;
  scaleOverride?: number;
  worldW: number;
  worldH: number;
  designW?: number;
  designH?: number;
  loadScale?: number;
}): { spawnX: number; spawnY: number; ox: number; oy: number; flipX: boolean; scaleX: number; scaleY: number } {
  const {
    fxName, box, x, y, team, scaleOverride,
    worldW, worldH, designW = 800, designH = 600, loadScale = 2,
  } = params;
  const cfg = getVfxDisplayConfig(fxName);
  const [vx, vy, vw, vh] = box;
  const oxRaw = vw > 0 ? -vx / vw : 0.5;
  const oyRaw = vh > 0 ? -vy / vh : 0.5;
  const viewLeft = designW * 0.5 - worldW * 0.5;
  const viewRight = viewLeft + worldW;
  const viewTop = designH * 0.5 - worldH * 0.5;
  const viewBottom = viewTop + worldH;

  if (cfg.anchorMode === 'stage') {
    return {
      spawnX: viewLeft, spawnY: viewTop, ox: oxRaw, oy: oyRaw, flipX: false,
      scaleX: (worldW / designW) / loadScale,
      scaleY: (worldH / designH) / loadScale,
    };
  }
  if (cfg.anchorMode === 'fullscreen') {
    const reqX = Math.max(cfg.swfScale, (x - (viewLeft - 24)) / Math.max(1, -vx), (viewRight + 24 - x) / Math.max(1, vx + vw));
    const reqY = Math.max(cfg.swfScale, (y - (viewTop - 24)) / Math.max(1, -vy), (viewBottom + 24 - y) / Math.max(1, vy + vh));
    const s = Math.max(reqX, reqY) / loadScale;
    return { spawnX: x, spawnY: y, ox: oxRaw, oy: oyRaw, flipX: false, scaleX: s, scaleY: s };
  }

  const flipX = team === 'enemy';
  const ox = flipX ? 1 - oxRaw : oxRaw;
  const base = scaleOverride ?? cfg.swfScale;

  if (cfg.anchorMode === 'sky') {
    const reqY = -vy > 1 ? Math.max(base, (y - (viewTop - 16)) / (-vy)) : base;
    return { spawnX: x, spawnY: y, ox, oy: oyRaw, flipX, scaleX: base / loadScale, scaleY: reqY / loadScale };
  }
  if (cfg.anchorMode === 'beam') {
    const forward = Math.max(1, vx + vw);
    const dist = flipX ? x - (viewLeft - 24) : viewRight + 24 - x;
    const reqX = Math.max(base, dist / forward);
    return { spawnX: x, spawnY: y, ox, oy: oyRaw, flipX, scaleX: reqX / loadScale, scaleY: base / loadScale };
  }
  const s = base / loadScale;
  return { spawnX: x, spawnY: y, ox, oy: oyRaw, flipX, scaleX: s, scaleY: s };
}

export function vfxFrameKey(fxName: string, frameIdx: number): string {
  return `vfx_${fxName}_${frameIdx}`;
}

export function vfxFrameUrl(fxName: string, frameIdx: number): string {
  return `assets/vfx/${fxName}/f${frameIdx.toString().padStart(3, '0')}.svg`;
}
