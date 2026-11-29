import Phaser from 'phaser';
import { flagPartSvgUrl, getFlagPartById } from '../data/flags.data';
import type { PlayerFlagConfig } from '../shared/types';
import { createDefaultFlag } from '../simulation/economy/FlagManager';
import { isSceneLive } from './DynamicSvgLoader';

const FLAG_TEX_SIZE = 256;
const svgImgCache = new Map<string, Promise<HTMLImageElement>>();
const inFlightFlags = new Map<string, Promise<void>>();
const flagCallbacks = new Map<string, Array<{ scene: Phaser.Scene; cb: (key: string) => void }>>();

function loadSvgImage(url: string): Promise<HTMLImageElement> {
  const hit = svgImgCache.get(url);
  if (hit) return hit;

  const task = fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error(`Flag SVG failed (${res.status}): ${url}`);
      return res.text();
    })
    .then((svgText) => {
      return new Promise<HTMLImageElement>((resolve, reject) => {
        const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
        const objUrl = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(objUrl);
          resolve(img);
        };
        img.onerror = () => {
          URL.revokeObjectURL(objUrl);
          reject(new Error(`Decode failed: ${url}`));
        };
        img.src = objUrl;
      });
    });

  svgImgCache.set(url, task);
  return task;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 0,
    parseInt(clean.slice(4, 6), 16) || 0,
  ];
}

function tintLayerCanvas(
  img: HTMLImageElement,
  tintHex: string | null,
  mode: 'fond' | 'symbole2' | 'symbole1',
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = FLAG_TEX_SIZE;
  c.height = FLAG_TEX_SIZE;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.drawImage(img, 0, 0, FLAG_TEX_SIZE, FLAG_TEX_SIZE);
  if (!tintHex) return c;

  const [tr, tg, tb] = parseHexRgb(tintHex);
  const imgData = ctx.getImageData(0, 0, FLAG_TEX_SIZE, FLAG_TEX_SIZE);
  const d = imgData.data;

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) continue;
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    if (mode !== 'fond' && lum <= 36) continue;

    let scale = 1;
    if (mode === 'fond') {
      scale = Math.max(0.38, Math.min(1.55, lum / 64));
    } else if (mode === 'symbole2') {
      scale = Math.max(0.82, Math.min(1.18, lum / 100));
    } else {
      scale = Math.max(0.65, Math.min(1.06, lum / 235));
    }
    d[i] = Math.min(255, Math.round(tr * scale));
    d[i + 1] = Math.min(255, Math.round(tg * scale));
    d[i + 2] = Math.min(255, Math.round(tb * scale));
  }

  ctx.putImageData(imgData, 0, 0);
  return c;
}

export function flagTextureKey(cfg: PlayerFlagConfig): string {
  const f = cfg.fondId;
  const s2 = cfg.symbole2Id ?? 'n';
  const s1 = cfg.symbole1Id ?? 'n';
  const ft = cfg.fondTint?.slice(1) ?? 'd';
  const s2t = cfg.symbole2Tint?.slice(1) ?? 'd';
  const s1t = cfg.symbole1Tint?.slice(1) ?? 'd';
  return `flag_${f}_${s2}_${s1}_${ft}_${s2t}_${s1t}`;
}

async function renderCompositeFlag(cfg: PlayerFlagConfig): Promise<HTMLCanvasElement> {
  const fondPart = getFlagPartById(cfg.fondId) ?? getFlagPartById(0)!;
  const sym2Part = getFlagPartById(cfg.symbole2Id);
  const sym1Part = getFlagPartById(cfg.symbole1Id);

  const [backImg, maskImg, overlayImg, fondImg, sym2Img, sym1Img] = await Promise.all([
    loadSvgImage('assets/flags/frame/back.svg'),
    loadSvgImage('assets/flags/frame/mask.svg'),
    loadSvgImage('assets/flags/frame/overlay.svg'),
    loadSvgImage(flagPartSvgUrl(fondPart)),
    sym2Part ? loadSvgImage(flagPartSvgUrl(sym2Part)) : Promise.resolve(null),
    sym1Part ? loadSvgImage(flagPartSvgUrl(sym1Part)) : Promise.resolve(null),
  ]);

  const inner = document.createElement('canvas');
  inner.width = FLAG_TEX_SIZE;
  inner.height = FLAG_TEX_SIZE;
  const ictx = inner.getContext('2d');
  if (ictx) {
    ictx.drawImage(tintLayerCanvas(fondImg, cfg.fondTint, 'fond'), 0, 0);
    if (sym2Img) ictx.drawImage(tintLayerCanvas(sym2Img, cfg.symbole2Tint, 'symbole2'), 0, 0);
    if (sym1Img) ictx.drawImage(tintLayerCanvas(sym1Img, cfg.symbole1Tint, 'symbole1'), 0, 0);
    ictx.globalCompositeOperation = 'destination-in';
    ictx.drawImage(maskImg, 0, 0, FLAG_TEX_SIZE, FLAG_TEX_SIZE);
  }

  const out = document.createElement('canvas');
  out.width = FLAG_TEX_SIZE;
  out.height = FLAG_TEX_SIZE;
  const ctx = out.getContext('2d');
  if (ctx) {
    ctx.drawImage(backImg, 0, 0, FLAG_TEX_SIZE, FLAG_TEX_SIZE);
    ctx.drawImage(inner, 0, 0);
    ctx.drawImage(overlayImg, 0, 0, FLAG_TEX_SIZE, FLAG_TEX_SIZE);
  }
  return out;
}

export function ensureFlagTexture(
  scene: Phaser.Scene,
  config: PlayerFlagConfig | undefined,
  onReady?: (key: string) => void,
): { key: string; ready: boolean } {
  const cfg = config ?? createDefaultFlag();
  const key = flagTextureKey(cfg);
  if (scene.textures.exists(key)) return { key, ready: true };

  if (onReady) {
    const list = flagCallbacks.get(key) ?? [];
    list.push({ scene, cb: onReady });
    flagCallbacks.set(key, list);
  }

  if (!inFlightFlags.has(key)) {
    const task = renderCompositeFlag(cfg)
      .then((canvas) => {
        if (isSceneLive(scene) && !scene.textures.exists(key)) {
          scene.textures.addImage(key, canvas as unknown as HTMLImageElement);
        }
        const cbs = flagCallbacks.get(key);
        flagCallbacks.delete(key);
        if (cbs) {
          for (const item of cbs) {
            if (isSceneLive(item.scene) && item.scene.textures.exists(key)) {
              item.cb(key);
            }
          }
        }
      })
      .catch(() => {
        flagCallbacks.delete(key);
      })
      .finally(() => {
        inFlightFlags.delete(key);
      });
    inFlightFlags.set(key, task);
  }

  return { key, ready: false };
}

export function createFlagBadge(
  scene: Phaser.Scene,
  x: number,
  y: number,
  size: number,
  config: PlayerFlagConfig | undefined,
  onClick?: () => void,
): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y);
  const bg = scene.add.rectangle(0, 0, size, size, 0x1a130f, 0.85).setStrokeStyle(1.5, 0xc49c54, 0.9);
  const img = scene.add.image(0, 0, '__DEFAULT').setVisible(false);
  c.add([bg, img]);

  const applyTex = (k: string) => {
    if (!c.active || !scene.textures.exists(k)) return;
    bg.setVisible(false);
    img.setTexture(k).setDisplaySize(size, size).setVisible(true);
  };

  const { key, ready } = ensureFlagTexture(scene, config, applyTex);
  if (ready) applyTex(key);

  if (onClick) {
    c.setSize(size, size).setInteractive({ useHandCursor: true });
    c.on('pointerover', () => c.setScale(1.06));
    c.on('pointerout', () => c.setScale(1));
    c.on('pointerup', onClick);
  }
  return c;
}
