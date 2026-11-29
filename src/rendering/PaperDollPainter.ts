import type Phaser from 'phaser';
import { getEquipment } from '../data/itemsExtra.data';
import type { EquipmentDef, UnitLoadout } from '../shared/types';
import { sanitizeLoadout } from '../simulation/units/EquipmentStats';
import type { RigAnimState } from './RigClipResolver';
import { getRigPartBitmap } from './SvgRasterizer';
import { ARTILLERY_VEC_MAP, rigPartKey } from './SwfAssetCatalog';
import { RIG_SVG_LOAD_SCALE } from './ViewportManager';

export const PAPER_DOLL_DPR = 2;

export interface RigBone {
  slot: string;
  m: [number, number, number, number, number, number];
}

export interface RigDataFile {
  animations: Record<string, RigBone[][]>;
  parts: Record<string, Record<string, [number, number, number, number]>>;
}

export interface SiegeAnimEntry {
  frames: number;
  box: [number, number, number, number];
}

export interface SiegeAnimsFile {
  siege: Record<string, SiegeAnimEntry>;
  anims: Record<string, SiegeAnimEntry>;
}

// Exact port of SWF UnitView::Refresh SetFrameOfAssets(itemVisualFrame, group) -> 0-based VF - 1
export function resolveSlotFrame(loadout: UnitLoadout, slot: string): number | null {
  const clean = sanitizeLoadout(loadout);
  const crt = getEquipment(clean.creatureId);
  const wpn = getEquipment(clean.weaponId);
  const shd = getEquipment(clean.shieldId);
  const arm = getEquipment(clean.armorId);
  const spc = getEquipment(clean.specialId);

  if (
    slot === 'ASSET_HEAD' || slot === 'ASSET_BODY' || slot === 'ASSET_ARMS01' ||
    slot === 'ASSET_ARMS02' || slot === 'ASSET_HANDS' || slot === 'ASSET_LEGS01' ||
    slot === 'ASSET_LEGS02' || slot === 'ASSET_FOOTS' || slot === 'ASSET_BACK'
  ) {
    return crt?.visualFrame ?? 2;
  }
  if (slot.startsWith('ASSET_HORSE_')) return spc?.mountVisual === 'horse' ? (spc.visualFrame ?? 2) : null;
  if (slot.startsWith('ASSET_ANIMAL_')) return spc?.mountVisual === 'boar' ? (spc.visualFrame ?? 7) : null;
  if (slot.startsWith('ASSET_ARMOR_')) return arm?.visualFrame ?? null;
  if (slot === 'ASSET_WEAPON') {
    if (!wpn) return null;
    return wpn.weaponKind === 'bow' ? 99 : (wpn.visualFrame ?? null);
  }
  if (slot === 'ASSET_SHIELD') {
    if (wpn?.weaponKind === 'bow') return wpn.visualFrame ?? null;
    return shd?.visualFrame ?? null;
  }
  return null;
}

export function paintPaperDollCanvas(params: {
  canvasTex: Phaser.Textures.CanvasTexture;
  logicalW: number;
  logicalH: number;
  clean: UnitLoadout;
  siegeItem?: EquipmentDef;
  siegePartKey?: string;
  siegeBox?: [number, number, number, number];
  siegeIdleBox?: [number, number, number, number];
  spc?: EquipmentDef;
  rigData?: RigDataFile;
  bones: RigBone[];
  anim: RigAnimState;
}): void {
  const { canvasTex, logicalW, logicalH, clean, siegeItem, siegePartKey, siegeBox, siegeIdleBox, spc, rigData, bones, anim } = params;
  const isSiege = Boolean(siegeItem);
  const isBehemoth = siegeItem?.artilleryVisual === 'steam_behemoth';
  const mounted = Boolean(spc?.mountVisual);

  const ctx = canvasTex.getContext();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, logicalW * PAPER_DOLL_DPR, logicalH * PAPER_DOLL_DPR);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.scale(PAPER_DOLL_DPR, PAPER_DOLL_DPR);

  const originX = logicalW * 0.5;
  const originY = isSiege ? logicalH * 0.84 : logicalH - 24;

  if (anim !== 'die') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(originX, originY + 2, isSiege ? 52 : mounted ? 38 : 22, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (siegeItem) {
    const fallbackKey = ARTILLERY_VEC_MAP[siegeItem.artilleryVisual ?? 'catapult'].key;
    const img = (siegePartKey ? getRigPartBitmap(siegePartKey) : undefined) ?? getRigPartBitmap(fallbackKey);
    if (img && img.width && img.height) {
      if (siegeBox && siegeIdleBox) {
        const sc = (isBehemoth ? 0.52 : 0.85) * 2;
        const idleCx = (siegeIdleBox[0] + siegeIdleBox[2] * 0.5) * sc;
        const idleBottom = (siegeIdleBox[1] + siegeIdleBox[3]) * sc - 10;
        ctx.save();
        ctx.translate(originX - idleCx, originY - idleBottom);
        ctx.scale(sc, sc);
        ctx.drawImage(img, siegeBox[0], siegeBox[1], siegeBox[2], siegeBox[3]);
        ctx.restore();
      } else {
        const sc = (isBehemoth ? 0.52 : 0.85) * (2 / RIG_SVG_LOAD_SCALE);
        ctx.drawImage(img, originX - (img.width * sc) / 2, originY - img.height * sc + 10, img.width * sc, img.height * sc);
      }
    }
    canvasTex.refresh();
    return;
  }

  for (const bone of bones) {
    const partFrame = resolveSlotFrame(clean, bone.slot);
    if (partFrame === null) continue;
    const meta = rigData?.parts[bone.slot]?.[String(partFrame)];
    const img = getRigPartBitmap(rigPartKey(bone.slot, partFrame));
    if (!meta || !img || !img.width || !img.height) continue;

    const [a, b, c, d, tx, ty] = bone.m;
    const [vx, vy, vw, vh] = meta;
    ctx.save();
    ctx.translate(originX, originY);
    ctx.transform(a, b, c, d, tx, ty);
    ctx.drawImage(img, vx, vy, vw, vh);
    ctx.restore();
  }

  canvasTex.refresh();
}
