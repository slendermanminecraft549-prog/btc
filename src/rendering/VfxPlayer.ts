import Phaser from 'phaser';
import { getSettings } from '../shared/settings';
import type { ProjectileVisual, Team } from '../shared/types';
import { ensureSvgTexture, isSceneLive, releaseTexture } from './DynamicSvgLoader';
import { computeVfxPlacement, PROJECTILE_VFX_MAP, vfxFrameKey, vfxFrameUrl } from './VfxCatalog';
import { computePhysicalViewport, DESIGN_HEIGHT, DESIGN_WIDTH, RIG_SVG_LOAD_SCALE } from './ViewportManager';

export interface VfxManifestEntry {
  frames: number;
  box: [number, number, number, number];
  fps: number;
  swfFrames: number;
}

interface ActiveVfx {
  fxName: string;
  entry: VfxManifestEntry;
  sprite: Phaser.GameObjects.Image;
  elapsed: number;
  waitSec: number;
  fps: number;
  lastFrame: number;
  ox: number;
  oy: number;
}

const MAX_VFX_TEXTURES = 180;
const vfxTexLru = new Map<string, number>();

export class VfxPlayer {
  private readonly scene: Phaser.Scene;
  private readonly active: ActiveVfx[] = [];
  private manifest: Record<string, VfxManifestEntry> | null = null;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.manifest = (scene.cache.json.get('vfx_manifest') as Record<string, VfxManifestEntry>) ?? null;
    scene.events.once('shutdown', () => this.clear());
  }

  private getManifest(): Record<string, VfxManifestEntry> | null {
    if (!this.manifest) {
      this.manifest = (this.scene.cache.json.get('vfx_manifest') as Record<string, VfxManifestEntry>) ?? null;
    }
    return this.manifest;
  }

  private ensureFrame(fxName: string, frameIdx: number, onReady?: () => void): { key: string; ready: boolean } {
    const key = vfxFrameKey(fxName, frameIdx);
    const url = vfxFrameUrl(fxName, frameIdx);
    if (this.scene.textures.exists(key)) {
      vfxTexLru.delete(key);
      vfxTexLru.set(key, Date.now());
      return { key, ready: true };
    }
    if (vfxTexLru.size > MAX_VFX_TEXTURES) {
      const oldest = vfxTexLru.keys().next().value;
      if (oldest) {
        vfxTexLru.delete(oldest);
        releaseTexture(this.scene, oldest);
      }
    }
    const ready = ensureSvgTexture(this.scene, key, url, onReady, RIG_SVG_LOAD_SCALE);
    if (ready) vfxTexLru.set(key, Date.now());
    return { key, ready };
  }

  public play(
    fxName: string,
    x: number,
    y: number,
    opts?: { team?: Team; scale?: number; depth?: number; fps?: number },
  ): void {
    const { quality } = getSettings();
    const maxCap = quality === 'low' ? 10 : quality === 'med' ? 22 : 36;
    if (this.active.length >= maxCap) return;

    const entry = this.getManifest()?.[fxName];
    if (!entry || entry.frames <= 0) return;

    for (let i = 0; i < entry.frames; i += 1) {
      this.ensureFrame(fxName, i);
    }

    const { worldW, worldH } = computePhysicalViewport();
    const p = computeVfxPlacement({
      fxName,
      box: entry.box,
      x,
      y,
      team: opts?.team,
      scaleOverride: opts?.scale,
      worldW,
      worldH,
      designW: DESIGN_WIDTH,
      designH: DESIGN_HEIGHT,
      loadScale: RIG_SVG_LOAD_SCALE,
    });
    const first = this.ensureFrame(fxName, 0);
    const sprite = this.scene.add
      .image(p.spawnX, p.spawnY, first.ready ? first.key : '__DEFAULT')
      .setOrigin(p.ox, p.oy)
      .setFlipX(p.flipX)
      .setScale(p.scaleX, p.scaleY)
      .setDepth(opts?.depth ?? 520)
      .setVisible(first.ready);

    this.active.push({
      fxName,
      entry,
      sprite,
      elapsed: 0,
      waitSec: 0,
      fps: opts?.fps ?? entry.fps ?? 15,
      lastFrame: first.ready ? 0 : -1,
      ox: p.ox,
      oy: p.oy,
    });
  }

  public getProjectileTexture(
    visual: Exclude<ProjectileVisual, 'arrow'>,
    animTimeSec: number,
  ): { key: string; ready: boolean; scale: number; rotate: boolean; ox: number; oy: number } {
    const cfg = PROJECTILE_VFX_MAP[visual];
    const entry = this.getManifest()?.[cfg.fxName];
    const total = Math.max(1, entry?.frames ?? 1);
    const frameIdx = total > 1 ? Math.floor(animTimeSec * 14) % total : 0;
    const res = this.ensureFrame(cfg.fxName, frameIdx);
    const [vx, vy, vw, vh] = entry?.box ?? [-12, -12, 24, 24];
    return {
      key: res.key,
      ready: res.ready,
      scale: cfg.scale / RIG_SVG_LOAD_SCALE,
      rotate: cfg.rotateAlongVelocity,
      ox: vw > 0 ? -vx / vw : 0.5,
      oy: vh > 0 ? -vy / vh : 0.5,
    };
  }

  public update(dtSec: number): void {
    if (!isSceneLive(this.scene)) return;
    for (let i = this.active.length - 1; i >= 0; i -= 1) {
      const fx = this.active[i];
      if (fx.lastFrame === -1) {
        const f0 = this.ensureFrame(fx.fxName, 0);
        if (f0.ready && fx.sprite.active) {
          fx.sprite.setTexture(f0.key).setOrigin(fx.ox, fx.oy).setVisible(true);
          fx.lastFrame = 0;
        } else if (fx.waitSec < 0.35) {
          fx.waitSec += dtSec;
          continue;
        }
      }
      fx.elapsed += dtSec;
      const frameIdx = Math.floor(fx.elapsed * fx.fps);
      if (frameIdx >= fx.entry.frames) {
        fx.sprite.destroy();
        this.active.splice(i, 1);
        continue;
      }
      if (frameIdx !== fx.lastFrame) {
        const res = this.ensureFrame(fx.fxName, frameIdx);
        if (res.ready && fx.sprite.active) {
          fx.sprite.setTexture(res.key).setOrigin(fx.ox, fx.oy).setVisible(true);
          fx.lastFrame = frameIdx;
        }
      }
    }
  }

  public clear(): void {
    for (const fx of this.active) {
      if (fx.sprite.active) fx.sprite.destroy();
    }
    this.active.length = 0;
  }
}
