import Phaser from 'phaser';
import { getSettings, subscribeSettings, type GraphicsQuality, type ScreenScaleMode } from '../shared/settings';
import { ensureImageTexture, isSceneLive, releaseTexture } from './DynamicSvgLoader';
import { SWF_BACKGROUNDS } from './SwfAssetCatalog';

export const DESIGN_WIDTH = 800;
export const DESIGN_HEIGHT = 600;
export const RIG_SVG_LOAD_SCALE = 2;

const TEXT_SUPER_RESOLUTION = 2;
const MAX_PHYS_WIDTH = 2560;
const MAX_PHYS_HEIGHT = 1440;

const PERSISTENT_BGS = new Set([
  'bg_title',
  'bg_flames',
  'bg_stone_ui',
  'bg_campaign',
  'bg_booster',
]);

let textHookInstalled = false;
let syncViewportFn: (() => void) | null = null;

function getQualityMaxDpr(quality: GraphicsQuality): number {
  if (quality === 'low') return 1.0;
  if (quality === 'med') return 1.5;
  return 2.0;
}

function getScaleFactor(
  physW: number,
  physH: number,
  mode: ScreenScaleMode,
): number {
  const fit = Math.min(physW / DESIGN_WIDTH, physH / DESIGN_HEIGHT);
  if (mode === 'zoom110') return fit * 1.1;
  if (mode === 'zoom125') return fit * 1.25;
  if (mode === 'zoom140') return fit * 1.4;
  if (mode === 'fill') return Math.max(physW / DESIGN_WIDTH, physH / DESIGN_HEIGHT);
  return fit;
}

export function installHiDpiTextFactory(): void {
  if (textHookInstalled) return;
  textHookInstalled = true;

  const proto = Phaser.GameObjects.GameObjectFactory.prototype;
  const origText = proto.text;
  proto.text = function patchedHiDpiText(
    this: Phaser.GameObjects.GameObjectFactory,
    x: number,
    y: number,
    text: string | string[],
    style?: Phaser.Types.GameObjects.Text.TextStyle,
  ): Phaser.GameObjects.Text {
    const mergedStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      ...style,
      resolution: style?.resolution ?? TEXT_SUPER_RESOLUTION,
    };
    const obj = origText.call(this, x, y, text, mergedStyle);
    obj.setResolution(mergedStyle.resolution ?? TEXT_SUPER_RESOLUTION);
    return obj;
  };
}

export function computePhysicalViewport(): {
  physW: number;
  physH: number;
  zoom: number;
  worldW: number;
  worldH: number;
} {
  const { quality, screenScale } = getSettings();
  const maxDpr = getQualityMaxDpr(quality);
  const dpr = typeof window !== 'undefined'
    ? Math.min(Math.max(window.devicePixelRatio || 1, 1), maxDpr)
    : 1;
  const cssW = typeof window !== 'undefined' ? Math.max(320, window.innerWidth) : DESIGN_WIDTH;
  const cssH = typeof window !== 'undefined' ? Math.max(240, window.innerHeight) : DESIGN_HEIGHT;
  let physW = Math.round(cssW * dpr);
  let physH = Math.round(cssH * dpr);
  if (physW > MAX_PHYS_WIDTH || physH > MAX_PHYS_HEIGHT) {
    const cap = Math.min(MAX_PHYS_WIDTH / physW, MAX_PHYS_HEIGHT / physH);
    physW = Math.max(320, Math.round(physW * cap));
    physH = Math.max(240, Math.round(physH * cap));
  }
  const zoom = getScaleFactor(physW, physH, screenScale);
  return {
    physW,
    physH,
    zoom,
    worldW: Math.max(DESIGN_WIDTH, physW / zoom),
    worldH: Math.max(DESIGN_HEIGHT, physH / zoom),
  };
}

export function applyCameraHiDpi(scene: Phaser.Scene): void {
  const cam = scene.cameras?.main;
  if (!cam) return;
  const { physW, physH, zoom } = computePhysicalViewport();
  if (cam.width !== physW || cam.height !== physH) {
    cam.setViewport(0, 0, physW, physH);
  }
  if (Math.abs(cam.zoom - zoom) > 0.0005) {
    cam.setZoom(zoom);
  }
  cam.centerOn(DESIGN_WIDTH * 0.5, DESIGN_HEIGHT * 0.5);
}

export function forceViewportSync(): void {
  syncViewportFn?.();
}

export function attachResponsiveViewport(game: Phaser.Game): void {
  let rafId = 0;
  const sync = () => {
    const { physW, physH } = computePhysicalViewport();
    if (game.scale.width !== physW || game.scale.height !== physH) {
      game.scale.resize(physW, physH);
    }
    if (game.canvas) {
      game.canvas.style.width = '100%';
      game.canvas.style.height = '100%';
    }
    game.scale.updateBounds();
    for (const sc of game.scene.getScenes(true)) {
      applyCameraHiDpi(sc);
      sc.events.emit('viewport-resized');
    }
  };
  const scheduleSync = () => {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      sync();
    });
  };

  syncViewportFn = sync;
  game.events.once('ready', () => {
    for (const sc of game.scene.getScenes(false)) {
      sc.events.on('create', () => applyCameraHiDpi(sc));
    }
    sync();
  });
  subscribeSettings(() => sync());

  if (typeof window !== 'undefined') {
    window.addEventListener('resize', scheduleSync);
    document.addEventListener('fullscreenchange', scheduleSync);
    const container = document.getElementById('game-container') ?? document.body;
    if (typeof ResizeObserver !== 'undefined' && container) {
      const ro = new ResizeObserver(() => scheduleSync());
      ro.observe(container);
    }
    window.addEventListener('keydown', (ev: KeyboardEvent) => {
      if (ev.key === 'f' || ev.key === 'F') {
        const tag = (ev.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        toggleBrowserFullscreen();
      }
    });
  }
}

export function isBrowserFullscreen(): boolean {
  return typeof document !== 'undefined' && Boolean(document.fullscreenElement);
}

export function toggleBrowserFullscreen(): void {
  if (typeof document === 'undefined') return;
  if (document.fullscreenElement) {
    void document.exitFullscreen?.();
  } else {
    void document.documentElement.requestFullscreen?.();
  }
}

export function drawFullBleedBackground(
  scene: Phaser.Scene,
  textureKey: string,
  fallbackColor = 0x16110e,
  shadeAlpha = 0.14,
  shadeColor = 0x120d0b,
): void {
  applyCameraHiDpi(scene);

  let bgImg: Phaser.GameObjects.Image | null = null;
  let bgRect: Phaser.GameObjects.Rectangle | null = null;

  const fit = () => {
    const { worldW, worldH } = computePhysicalViewport();
    const padW = Math.ceil(worldW + 8);
    const padH = Math.ceil(worldH + 8);
    if (bgImg && bgImg.active) {
      const scale = Math.max(padW / Math.max(1, bgImg.width), padH / Math.max(1, bgImg.height));
      bgImg.setScale(scale);
    }
    if (bgRect && bgRect.active) bgRect.setSize(padW, padH);
    if (shade && shade.active) shade.setSize(padW, padH);
  };

  const shade = shadeAlpha > 0
    ? scene.add.rectangle(400, 300, 800, 600, shadeColor, shadeAlpha).setDepth(-19)
    : null;

  const bgUrl = SWF_BACKGROUNDS[textureKey];
  if (scene.textures.exists(textureKey)) {
    bgImg = scene.add.image(400, 300, textureKey).setDepth(-20);
  } else {
    bgRect = scene.add.rectangle(400, 300, 800, 600, fallbackColor, 1).setDepth(-20);
    if (bgUrl) {
      ensureImageTexture(scene, textureKey, bgUrl, () => {
        if (!isSceneLive(scene) || !scene.textures.exists(textureKey)) return;
        bgRect?.destroy();
        bgRect = null;
        bgImg = scene.add.image(400, 300, textureKey).setDepth(-20);
        fit();
      });
    }
  }

  fit();
  scene.events.on('viewport-resized', fit);
  scene.events.once('shutdown', () => {
    scene.events.off('viewport-resized', fit);
    if (bgUrl && !PERSISTENT_BGS.has(textureKey)) {
      queueMicrotask(() => releaseTexture(scene, textureKey));
    }
  });
}
