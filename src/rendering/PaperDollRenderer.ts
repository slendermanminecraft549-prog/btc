import Phaser from 'phaser';
import { getEquipment } from '../data/itemsExtra.data';
import type { UnitLoadout } from '../shared/types';
import { sanitizeLoadout } from '../simulation/units/EquipmentStats';
import { collectInUseTextureKeys, isSceneLive } from './DynamicSvgLoader';
import {
  PAPER_DOLL_DPR,
  paintPaperDollCanvas,
  resolveSlotFrame,
  type RigBone,
  type RigDataFile,
  type SiegeAnimEntry,
  type SiegeAnimsFile,
} from './PaperDollPainter';
import { resolveRigClipName, resolveSiegeClipName, type RigAnimState } from './RigClipResolver';
import { ensureRigPartsLoaded } from './SvgRasterizer';
import { ARTILLERY_VEC_MAP, rigPartKey, rigPartUrl } from './SwfAssetCatalog';
import { RIG_SVG_LOAD_SCALE } from './ViewportManager';

export type { RigAnimState };
export { PAPER_DOLL_DPR };

const MAX_PAPER_DOLL_TEXTURES = 220;
const KEEP_PAPER_DOLL_ON_TRIM = 160;
const KEEP_PAPER_DOLL_ON_SHUTDOWN = 36;

const paperDollLru = new Map<string, number>();
const hookedScenes = new WeakSet<Phaser.Scene>();

export function paperDollScale(logicalScale: number): number {
  return logicalScale / PAPER_DOLL_DPR;
}

function trimPaperDollCache(scene: Phaser.Scene, keepCount: number, minAgeMs: number): void {
  if (paperDollLru.size <= keepCount) return;
  const now = Date.now();
  const inUse = collectInUseTextureKeys(scene);
  for (const [key, lastUsed] of Array.from(paperDollLru.entries())) {
    if (paperDollLru.size <= keepCount) break;
    if (now - lastUsed < minAgeMs || inUse.has(key)) continue;
    paperDollLru.delete(key);
    if (scene?.textures?.exists(key)) scene.textures.remove(key);
  }
}

function touchPaperDoll(scene: Phaser.Scene, key: string): void {
  if (!hookedScenes.has(scene)) {
    hookedScenes.add(scene);
    scene.events.once('shutdown', () => {
      hookedScenes.delete(scene);
      queueMicrotask(() => trimPaperDollCache(scene, KEEP_PAPER_DOLL_ON_SHUTDOWN, 300));
    });
  }
  paperDollLru.delete(key);
  paperDollLru.set(key, Date.now());
  if (paperDollLru.size > MAX_PAPER_DOLL_TEXTURES) {
    trimPaperDollCache(scene, KEEP_PAPER_DOLL_ON_TRIM, 6_000);
  }
}

export function loadoutTextureKey(
  loadout: UnitLoadout,
  anim: RigAnimState = 'idle',
  frameIdx = 0,
  variant: 0 | 1 | 2 = 0,
): string {
  const c = sanitizeLoadout(loadout);
  const vSfx = anim === 'attack' && variant > 0 ? `_v${variant}` : '';
  return `rigtex_${c.creatureId}_${c.weaponId ?? '0'}_${c.shieldId ?? '0'}_${c.armorId ?? '0'}_${c.specialId ?? '0'}_${anim}${vSfx}_${frameIdx}`;
}

export function ensurePaperDollTexture(
  scene: Phaser.Scene,
  loadout: UnitLoadout,
  anim: RigAnimState = 'idle',
  frameIdx = 0,
  onAsyncReady?: (texKey: string) => void,
  variant: 0 | 1 | 2 = 0,
): string {
  const clean = sanitizeLoadout(loadout);
  const crt = getEquipment(clean.creatureId);
  const wpn = getEquipment(clean.weaponId);
  const siegeItem = crt?.weaponKind === 'artillery' ? crt : wpn?.weaponKind === 'artillery' ? wpn : undefined;
  const isSiege = Boolean(siegeItem);
  const spc = getEquipment(clean.specialId);
  const mounted = Boolean(spc?.mountVisual);
  const isBehemoth = siegeItem?.artilleryVisual === 'steam_behemoth';

  const rigData = scene.cache.json.get('rig_data') as RigDataFile | undefined;
  const siegeAnims = scene.cache.json.get('siege_anims') as SiegeAnimsFile | undefined;

  let siegeMeta: SiegeAnimEntry | undefined;
  let siegeIdleMeta: SiegeAnimEntry | undefined;
  let siegePartKey: string | undefined;
  let siegePartUrl: string | undefined;
  let clampedFrame = 0;
  let bones: RigBone[] = [];

  if (isSiege && siegeItem) {
    const artVis = siegeItem.artilleryVisual ?? 'catapult';
    const siegeClip = resolveSiegeClipName(artVis, anim);
    siegeMeta = siegeAnims?.siege?.[siegeClip];
    siegeIdleMeta = siegeAnims?.siege?.[resolveSiegeClipName(artVis, 'idle')];
    const totalF = Math.max(1, siegeMeta?.frames ?? 1);
    clampedFrame = Math.abs(frameIdx) % totalF;
    if (siegeMeta) {
      siegePartKey = `siege_${siegeClip}_${clampedFrame}`;
      siegePartUrl = `assets/vectors/${siegeClip}/f${clampedFrame.toString().padStart(3, '0')}.svg`;
    }
  } else {
    const clipName = resolveRigClipName(clean, anim, variant);
    const clipFrames = rigData?.animations[clipName] ?? rigData?.animations.idle_1hand;
    const totalF = Math.max(1, clipFrames?.length ?? 6);
    clampedFrame = Math.abs(frameIdx) % totalF;
    bones = clipFrames?.[clampedFrame] ?? [];
  }

  const key = loadoutTextureKey(clean, anim, clampedFrame, isSiege ? 0 : variant);
  if (scene.textures.exists(key)) {
    touchPaperDoll(scene, key);
    return key;
  }

  let logicalW = isBehemoth ? 184 : isSiege ? 160 : mounted ? 172 : 148;
  let logicalH = isBehemoth ? 184 : isSiege ? 144 : mounted ? 166 : 148;
  if (isSiege && siegeMeta && siegeIdleMeta) {
    const sc = (isBehemoth ? 0.52 : 0.85) * 2;
    const [ix, iy, iw, ih] = siegeIdleMeta.box;
    const [bx, by, bw, bh] = siegeMeta.box;
    const idleCx = (ix + iw * 0.5) * sc;
    const idleBottom = (iy + ih) * sc - 10;
    const reqW = Math.max(2 * (8 + idleCx - bx * sc), 2 * (8 - idleCx + (bx + bw) * sc));
    const reqH = Math.max((8 + idleBottom - by * sc) / 0.84, (8 - idleBottom + (by + bh) * sc) / 0.16);
    logicalW = Math.max(logicalW, Math.ceil(reqW));
    logicalH = Math.max(logicalH, Math.ceil(reqH));
  }

  const canvasTex = scene.textures.createCanvas(key, logicalW * PAPER_DOLL_DPR, logicalH * PAPER_DOLL_DPR);
  if (!canvasTex) return key;
  touchPaperDoll(scene, key);

  const paintParams = {
    canvasTex, logicalW, logicalH, clean, siegeItem, siegePartKey,
    siegeBox: siegeMeta?.box, siegeIdleBox: siegeIdleMeta?.box,
    spc, rigData, bones, anim,
  };
  paintPaperDollCanvas(paintParams);

  const neededMap = new Map<string, string>();
  if (siegeItem) {
    if (siegePartKey && siegePartUrl) {
      neededMap.set(siegePartKey, siegePartUrl);
    } else {
      const siegeDef = ARTILLERY_VEC_MAP[siegeItem.artilleryVisual ?? 'catapult'];
      neededMap.set(siegeDef.key, siegeDef.url);
    }
  } else if (rigData) {
    for (const bone of bones) {
      const pf = resolveSlotFrame(clean, bone.slot);
      if (pf === null || !rigData.parts[bone.slot]?.[String(pf)]) continue;
      neededMap.set(rigPartKey(bone.slot, pf), rigPartUrl(bone.slot, pf));
    }
  }

  if (neededMap.size > 0) {
    const needed = Array.from(neededMap.entries()).map(([k, url]) => ({ key: k, url }));
    ensureRigPartsLoaded(needed, RIG_SVG_LOAD_SCALE, () => {
      if (!isSceneLive(scene) || !scene.textures.exists(key)) return;
      paintPaperDollCanvas(paintParams);
      if (onAsyncReady) onAsyncReady(key);
    });
  }

  return key;
}
