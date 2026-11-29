import Phaser from 'phaser';
import { getSettings } from '../shared/settings';
import type { Team, UnitLoadout } from '../shared/types';
import { ensureSvgTexture, isSceneLive } from './DynamicSvgLoader';
import { ensurePaperDollTexture, paperDollScale } from './PaperDollRenderer';
import { RIG_SVG_LOAD_SCALE } from './ViewportManager';

interface AnimMetaEntry {
  frames: number;
  box: [number, number, number, number];
}

interface SiegeAnimsFile {
  anims: Record<string, AnimMetaEntry>;
}

interface ActiveCorpse {
  sprite: Phaser.GameObjects.Image;
  loadout: UnitLoadout;
  elapsed: number;
  lastFrame: number;
}

interface ActiveRaise {
  clipName: string;
  meta: AnimMetaEntry;
  sprite: Phaser.GameObjects.Image;
  elapsed: number;
  lastFrame: number;
  ox: number;
  oy: number;
}

const CORPSE_ANIM_DUR = 0.62;
const CORPSE_HOLD_DUR = 0.95;
const CORPSE_FADE_DUR = 0.4;
const MAX_CORPSES = 36;

export class DeathAndSummonVisuals {
  private readonly scene: Phaser.Scene;
  private readonly corpses: ActiveCorpse[] = [];
  private readonly raises: ActiveRaise[] = [];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    scene.events.once('shutdown', () => this.clear());
  }

  public spawnDeathAnim(
    loadout: UnitLoadout,
    team: Team,
    x: number,
    y: number,
    caseWidth = 1,
    caseHeight = 1,
  ): void {
    if (getSettings().quality === 'low') return;
    while (this.corpses.length >= MAX_CORPSES) {
      const oldest = this.corpses.shift();
      oldest?.sprite.destroy();
    }
    const texKey = ensurePaperDollTexture(this.scene, loadout, 'die', 0);
    const sprite = this.scene.add
      .image(x, y + (caseHeight > 1 ? 14 : 9), texKey)
      .setOrigin(0.5, 0.84)
      .setFlipX(team === 'enemy')
      .setScale(paperDollScale(caseHeight >= 3 ? 0.96 : caseWidth > 1 ? 0.84 : 0.64))
      .setDepth(90 + y * 0.05);

    this.corpses.push({ sprite, loadout, elapsed: 0, lastFrame: 0 });
  }

  public spawnRaiseAnim(kind: 'undead' | 'demon_warrior' | 'immortal_warrior', team: Team, x: number, y: number): void {
    const clipName = kind === 'undead' ? 'ANIM_SKELETON_RAISE' : 'ANIM_SKELETON_WARRIOR_RAISE';
    const animsFile = this.scene.cache.json.get('siege_anims') as SiegeAnimsFile | undefined;
    const meta = animsFile?.anims?.[clipName];
    if (!meta || meta.frames <= 0) return;

    for (let i = 0; i < meta.frames; i += 1) {
      ensureSvgTexture(
        this.scene,
        `anim_${clipName}_${i}`,
        `assets/vectors/${clipName}/f${i.toString().padStart(3, '0')}.svg`,
        undefined,
        RIG_SVG_LOAD_SCALE,
      );
    }

    const [vx, vy, vw, vh] = meta.box;
    const flipX = team === 'enemy';
    const ox = flipX ? 1 - (-vx / vw) : -vx / vw;
    const oy = -vy / vh;
    const firstKey = `anim_${clipName}_0`;
    const ready = this.scene.textures.exists(firstKey);
    const sprite = this.scene.add
      .image(x, y + 9, ready ? firstKey : '__DEFAULT')
      .setOrigin(ox, oy)
      .setFlipX(flipX)
      .setScale(0.48 / RIG_SVG_LOAD_SCALE)
      .setDepth(495)
      .setVisible(ready);

    this.raises.push({ clipName, meta, sprite, elapsed: 0, lastFrame: ready ? 0 : -1, ox, oy });
  }

  public getLarvaTextureKey(animTime: number, animSeed: number): string {
    const animsFile = this.scene.cache.json.get('siege_anims') as SiegeAnimsFile | undefined;
    const total = Math.max(1, animsFile?.anims?.ANIM_LARVA?.frames ?? 15);
    const frameIdx = Math.floor(animTime * 12 + animSeed) % total;
    const key = `anim_ANIM_LARVA_${frameIdx}`;
    const url = `assets/vectors/ANIM_LARVA/f${frameIdx.toString().padStart(3, '0')}.svg`;
    if (ensureSvgTexture(this.scene, key, url, undefined, RIG_SVG_LOAD_SCALE)) {
      return key;
    }
    return this.scene.textures.exists('vec_larva') ? 'vec_larva' : key;
  }

  public update(dtSec: number): void {
    if (!isSceneLive(this.scene)) return;

    for (let i = this.corpses.length - 1; i >= 0; i -= 1) {
      const c = this.corpses[i];
      c.elapsed += dtSec;
      const totalLife = CORPSE_ANIM_DUR + CORPSE_HOLD_DUR + CORPSE_FADE_DUR;
      if (c.elapsed >= totalLife) {
        c.sprite.destroy();
        this.corpses.splice(i, 1);
        continue;
      }
      const frame = Math.min(7, Math.floor((c.elapsed / CORPSE_ANIM_DUR) * 8));
      if (frame !== c.lastFrame) {
        c.lastFrame = frame;
        const nextTex = ensurePaperDollTexture(this.scene, c.loadout, 'die', frame);
        if (c.sprite.active && c.sprite.texture.key !== nextTex) {
          c.sprite.setTexture(nextTex);
        }
      }
      if (c.elapsed > CORPSE_ANIM_DUR + CORPSE_HOLD_DUR) {
        const fadeRatio = (c.elapsed - CORPSE_ANIM_DUR - CORPSE_HOLD_DUR) / CORPSE_FADE_DUR;
        c.sprite.setAlpha(Math.max(0, 1 - fadeRatio));
      }
    }

    for (let i = this.raises.length - 1; i >= 0; i -= 1) {
      const r = this.raises[i];
      r.elapsed += dtSec;
      const frame = Math.floor(r.elapsed * 14);
      if (frame >= r.meta.frames) {
        r.sprite.destroy();
        this.raises.splice(i, 1);
        continue;
      }
      if (frame !== r.lastFrame) {
        const key = `anim_${r.clipName}_${frame}`;
        if (this.scene.textures.exists(key) && r.sprite.active) {
          r.sprite.setTexture(key).setOrigin(r.ox, r.oy).setVisible(true);
          r.lastFrame = frame;
        }
      }
    }
  }

  public clear(): void {
    for (const c of this.corpses) if (c.sprite.active) c.sprite.destroy();
    for (const r of this.raises) if (r.sprite.active) r.sprite.destroy();
    this.corpses.length = 0;
    this.raises.length = 0;
  }
}
