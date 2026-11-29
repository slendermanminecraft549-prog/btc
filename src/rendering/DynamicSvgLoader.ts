import Phaser from 'phaser';
import type { EquipmentDef } from '../shared/types';
import { closeBitmapSource, rasterizeSvgToBitmap } from './SvgRasterizer';
import { itemIconKey, itemIconUrl } from './SwfAssetCatalog';
import { RIG_SVG_LOAD_SCALE } from './ViewportManager';

const MAX_ICON_TEXTURES = 160;
const KEEP_ICON_TEXTURES = 96;
const ICON_IDLE_MS = 10_000;

interface SceneLoaderState {
  pendingCallbacks: Map<string, Array<() => void>>;
  failedKeys: Set<string>;
  hooked: boolean;
  startScheduled: boolean;
}

export function isSceneLive(scene: Phaser.Scene | undefined): boolean {
  const status = scene?.sys?.settings?.status;
  return status === Phaser.Scenes.CREATING || status === Phaser.Scenes.RUNNING;
}

const sceneStates = new WeakMap<Phaser.Scene, SceneLoaderState>();
const hookedIconScenes = new WeakSet<Phaser.Scene>();
const inFlightSvgTextures = new Map<string, Promise<void>>();
const svgCallbacks = new Map<string, Array<{ scene: Phaser.Scene; cb: () => void }>>();
const failedSvgKeys = new Set<string>();
const iconTextureLru = new Map<string, number>();

function getSceneState(scene: Phaser.Scene): SceneLoaderState {
  let st = sceneStates.get(scene);
  if (!st) {
    st = { pendingCallbacks: new Map(), failedKeys: new Set(), hooked: false, startScheduled: false };
    sceneStates.set(scene, st);
  }
  return st;
}

function walkObjectTextures(list: unknown[], out: Set<string>): void {
  for (const obj of list) {
    const item = obj as { texture?: { key?: string }; list?: unknown[] };
    if (item.texture?.key) out.add(item.texture.key);
    if (Array.isArray(item.list)) walkObjectTextures(item.list, out);
  }
}

export function collectInUseTextureKeys(scene: Phaser.Scene): Set<string> {
  const used = new Set<string>();
  const scenes = scene?.game?.scene?.getScenes(true) ?? (scene ? [scene] : []);
  for (const sc of scenes) {
    if (sc?.children?.list) walkObjectTextures(sc.children.list, used);
  }
  return used;
}

function trimIconCache(scene: Phaser.Scene, targetCount: number, minAgeMs: number, skipKey?: string): void {
  if (iconTextureLru.size <= targetCount) return;
  const now = Date.now();
  const inUse = collectInUseTextureKeys(scene);
  for (const [oldKey, lastUsed] of Array.from(iconTextureLru.entries())) {
    if (iconTextureLru.size <= targetCount) break;
    if (oldKey === skipKey || inUse.has(oldKey)) continue;
    if (now - lastUsed < minAgeMs && iconTextureLru.size <= MAX_ICON_TEXTURES) continue;
    releaseTexture(scene, oldKey, inUse);
  }
}

function touchIconTexture(scene: Phaser.Scene, key: string): void {
  if (!key.startsWith('icon_')) return;
  if (!hookedIconScenes.has(scene)) {
    hookedIconScenes.add(scene);
    scene.events.once('shutdown', () => {
      hookedIconScenes.delete(scene);
      queueMicrotask(() => trimIconCache(scene, KEEP_ICON_TEXTURES, 300));
    });
  }
  iconTextureLru.delete(key);
  iconTextureLru.set(key, Date.now());
  if (iconTextureLru.size > MAX_ICON_TEXTURES) {
    trimIconCache(scene, KEEP_ICON_TEXTURES, ICON_IDLE_MS, key);
  }
}

export function releaseTexture(scene: Phaser.Scene, key: string, inUseKeys?: Set<string>): boolean {
  if (!scene?.textures?.exists(key)) {
    iconTextureLru.delete(key);
    return false;
  }
  const used = inUseKeys ?? collectInUseTextureKeys(scene);
  if (used.has(key)) return false;
  iconTextureLru.delete(key);
  const src = scene.textures.get(key).getSourceImage();
  scene.textures.remove(key);
  closeBitmapSource(src);
  return true;
}

function flushKeyCallbacks(scene: Phaser.Scene, st: SceneLoaderState, key: string): void {
  const cbs = st.pendingCallbacks.get(key);
  if (!cbs) return;
  st.pendingCallbacks.delete(key);
  if (!isSceneLive(scene)) return;
  for (const cb of cbs) cb();
}

function attachLoaderHandlers(scene: Phaser.Scene, st: SceneLoaderState): void {
  if (st.hooked) return;
  st.hooked = true;

  const onFileComplete = (key: string) => {
    if (scene.textures.exists(key)) flushKeyCallbacks(scene, st, key);
  };
  const onLoadError = (file: { key?: string }) => {
    if (!file?.key) return;
    st.failedKeys.add(file.key);
    st.pendingCallbacks.delete(file.key);
  };
  const onShutdown = () => {
    scene.load.off('filecomplete', onFileComplete);
    scene.load.off('loaderror', onLoadError);
    scene.load.off('complete', onComplete);
    st.hooked = false;
    st.startScheduled = false;
    st.pendingCallbacks.clear();
  };
  const onComplete = () => {
    scene.load.off('filecomplete', onFileComplete);
    scene.load.off('loaderror', onLoadError);
    scene.events.off('shutdown', onShutdown);
    st.hooked = false;

    for (const key of Array.from(st.pendingCallbacks.keys())) {
      if (scene.textures.exists(key)) flushKeyCallbacks(scene, st, key);
      else if (st.failedKeys.has(key)) st.pendingCallbacks.delete(key);
    }

    if (st.pendingCallbacks.size > 0 && isSceneLive(scene) && !scene.load.isLoading()) {
      attachLoaderHandlers(scene, st);
      scene.load.start();
    }
  };

  scene.load.on('filecomplete', onFileComplete);
  scene.load.on('loaderror', onLoadError);
  scene.load.once('complete', onComplete);
  scene.events.once('shutdown', onShutdown);
}

export function ensureSvgTexture(
  scene: Phaser.Scene, key: string, url: string, onLoaded?: () => void, scale: number = RIG_SVG_LOAD_SCALE,
): boolean {
  if (scene.textures.exists(key)) {
    touchIconTexture(scene, key);
    return true;
  }
  if (failedSvgKeys.has(key)) return false;

  if (onLoaded) {
    const cbs = svgCallbacks.get(key) ?? [];
    cbs.push({ scene, cb: onLoaded });
    svgCallbacks.set(key, cbs);
  }

  if (!inFlightSvgTextures.has(key)) {
    const task = rasterizeSvgToBitmap(url, scale)
      .then((bmp) => {
        if (!scene.textures.exists(key)) scene.textures.addImage(key, bmp as unknown as HTMLImageElement);
        else closeBitmapSource(bmp);
        touchIconTexture(scene, key);
        const list = svgCallbacks.get(key);
        svgCallbacks.delete(key);
        if (list) {
          for (const item of list) {
            if (isSceneLive(item.scene)) item.cb();
          }
        }
      })
      .catch(() => {
        failedSvgKeys.add(key);
        svgCallbacks.delete(key);
      })
      .finally(() => {
        inFlightSvgTextures.delete(key);
      });
    inFlightSvgTextures.set(key, task);
  }
  return false;
}

export function ensureImageTexture(scene: Phaser.Scene, key: string, url: string, onLoaded?: () => void): boolean {
  if (scene.textures.exists(key)) return true;
  const st = getSceneState(scene);
  if (st.failedKeys.has(key)) return false;

  let list = st.pendingCallbacks.get(key);
  if (!list) {
    list = [];
    st.pendingCallbacks.set(key, list);
    scene.load.image(key, url);
  }
  if (onLoaded) list.push(onLoaded);

  attachLoaderHandlers(scene, st);
  if (!scene.load.isLoading() && !st.startScheduled && isSceneLive(scene)) {
    st.startScheduled = true;
    queueMicrotask(() => {
      st.startScheduled = false;
      if (isSceneLive(scene) && !scene.load.isLoading() && st.pendingCallbacks.size > 0) {
        attachLoaderHandlers(scene, st);
        scene.load.start();
      }
    });
  }
  return false;
}

export function ensureItemIconLoaded(
  scene: Phaser.Scene, item: EquipmentDef, onLoaded?: () => void,
): { key: string; ready: boolean } {
  const vf = item.visualFrame ?? 2;
  const key = itemIconKey(item.slot, vf);
  return { key, ready: ensureSvgTexture(scene, key, itemIconUrl(item.slot, vf), onLoaded) };
}

export function ensureSvgBatchLoaded(
  scene: Phaser.Scene, entries: Array<{ key: string; url: string }>, onAllReady?: () => void,
): boolean {
  const missing = entries.filter((e) => !scene.textures.exists(e.key));
  if (missing.length === 0) return true;
  let remaining = missing.length;
  for (const entry of missing) {
    ensureSvgTexture(scene, entry.key, entry.url, () => {
      remaining -= 1;
      if (remaining <= 0) onAllReady?.();
    });
  }
  return false;
}
