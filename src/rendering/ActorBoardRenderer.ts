import Phaser from 'phaser';
import { getLang } from '../i18n';
import { formatBattleEventLabel } from '../i18n/itemFormatter';
import type { BattleEvent } from '../shared/events';
import { getSettings } from '../shared/settings';
import type { GridActorSnapshot, RoundSnapshot } from '../shared/types';
import { CASE_H } from '../simulation/units/GridActor';
import { gameAudio } from './AudioManager';
import { getRangedFireSfx, getSpellCastSfx, getVfxSfx } from './BattleSfxMapper';
import { DeathAndSummonVisuals } from './DeathAndSummonVisuals';
import { ensurePaperDollTexture, paperDollScale } from './PaperDollRenderer';
import { resolveActorAnimFrame, type ActorAnimTracker } from './RigClipResolver';
import { UI_FONT } from './SwfAssetCatalog';
import { VfxPlayer } from './VfxPlayer';
import { RIG_SVG_LOAD_SCALE } from './ViewportManager';

interface ActorVis extends ActorAnimTracker {
  sprite: Phaser.GameObjects.Image;
  defBg: Phaser.GameObjects.Rectangle;
  defFill: Phaser.GameObjects.Rectangle;
  castRing: Phaser.GameObjects.Graphics;
}

interface ProjVis {
  img: Phaser.GameObjects.Image;
  prevX: number;
  prevY: number;
}

export class ActorBoardRenderer {
  private readonly scene: Phaser.Scene;
  private readonly actors = new Map<string, ActorVis>();
  private readonly projectiles = new Map<string, ProjVis>();
  private readonly vfx: VfxPlayer;
  private readonly deathVisuals: DeathAndSummonVisuals;
  private animTime = 0;
  private activeFloats = 0;
  private lastHitFxMs = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.vfx = new VfxPlayer(scene);
    this.deathVisuals = new DeathAndSummonVisuals(scene);
  }

  public sync(snap: RoundSnapshot, dtSec = 0): void {
    this.animTime += dtSec;
    this.vfx.update(dtSec);
    this.deathVisuals.update(dtSec);

    const activeIds = new Set(snap.actors.map((a) => a.id));
    for (const [id, vis] of this.actors) {
      if (!activeIds.has(id)) {
        vis.sprite.destroy();
        vis.defBg.destroy();
        vis.defFill.destroy();
        vis.castRing.destroy();
        this.actors.delete(id);
      }
    }
    for (const actor of snap.actors) {
      this.syncActor(actor, dtSec);
    }
    this.syncProjectiles(snap);
  }

  private syncActor(actor: GridActorSnapshot, dtSec: number): void {
    let vis = this.actors.get(actor.id);
    if (!vis) {
      const texKey = ensurePaperDollTexture(this.scene, actor.loadout, 'idle', 0);
      const sprite = this.scene.add
        .image(actor.x, actor.y, texKey)
        .setOrigin(0.5, 0.84)
        .setScale(paperDollScale(actor.caseHeight >= 3 ? 0.96 : actor.caseWidth > 1 ? 0.84 : 0.64));
      sprite.setFlipX(actor.team === 'enemy');

      const barW = actor.caseWidth > 1 ? 30 : 14;
      const barY = actor.y + (actor.caseHeight * CASE_H) / 2 - 3;
      const defBg = this.scene.add.rectangle(actor.x, barY, barW, 3, 0x1a1312, 0.92);
      const defFill = this.scene.add
        .rectangle(actor.x - barW / 2, barY, barW, 3, actor.team === 'player' ? 0x45d66e : 0xeb4c42, 1)
        .setOrigin(0, 0.5);

      const castRing = this.scene.add.graphics().setDepth(320);
      const animSeed = (this.actors.size * 1.37) % 6;
      vis = {
        sprite, defBg, defFill, castRing, animSeed,
        lastAttackSeq: actor.attackSeq, attackAnimElapsed: -1, attackAnimKind: null,
      };
      this.actors.set(actor.id, vis);
    }

    if (!actor.alive) {
      vis.attackAnimElapsed = -1; vis.attackAnimKind = null;
      vis.sprite.setVisible(false); vis.defBg.setVisible(false); vis.defFill.setVisible(false); vis.castRing.clear();
      return;
    }

    const { rigAnim, frameIdx } = resolveActorAnimFrame(actor, vis, this.animTime, dtSec);
    const nextTex = actor.isLarva
      ? this.deathVisuals.getLarvaTextureKey(this.animTime, vis.animSeed)
      : ensurePaperDollTexture(this.scene, actor.loadout, rigAnim, frameIdx, undefined, actor.attackVariant);
    if (vis.sprite.texture.key !== nextTex && this.scene.textures.exists(nextTex)) {
      vis.sprite.setTexture(nextTex).setOrigin(0.5, 0.84);
    }
    const isLarvaTex = nextTex.startsWith('anim_ANIM_LARVA') || nextTex === 'vec_larva';
    vis.sprite.setScale(
      isLarvaTex
        ? 0.55 / RIG_SVG_LOAD_SCALE
        : paperDollScale(actor.caseHeight >= 3 ? 0.96 : actor.caseWidth > 1 ? 0.84 : 0.64),
    );

    const barW = actor.caseWidth > 1 ? 30 : 14;
    const barY = actor.y + (actor.caseHeight * CASE_H) / 2 - 3;
    const ringY = actor.y - (actor.caseHeight * CASE_H) / 2 + 6;
    vis.sprite
      .setVisible(true).setFlipX(actor.team === 'enemy')
      .setPosition(actor.x, actor.y + (actor.caseHeight > 1 ? 14 : 9))
      .setDepth(100 + actor.row * 25 + actor.y * 0.05)
      .setTint(actor.attackFlash > 0.1 ? 0xfff2bf : 0xffffff);

    const defRatio = Phaser.Math.Clamp(actor.def / Math.max(1, actor.maxDef), 0, 1);
    vis.defBg.setVisible(true).setPosition(actor.x, barY).setDepth(300 + actor.row);
    vis.defFill.setVisible(true).setPosition(actor.x - barW / 2, barY).setDisplaySize(barW * defRatio, 3).setDepth(301 + actor.row);

    vis.castRing.clear();
    if (actor.castProgress > 0 || actor.reloadProgress > 0) {
      const isCast = actor.castProgress > 0;
      vis.castRing.lineStyle(isCast ? 2.5 : 2, isCast ? 0x62e3ff : 0xffd257, isCast ? 0.95 : 0.85);
      vis.castRing.beginPath();
      vis.castRing.arc(actor.x, ringY, isCast ? 7 : 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (isCast ? actor.castProgress : actor.reloadProgress));
      vis.castRing.strokePath();
    }
  }

  private syncProjectiles(snap: RoundSnapshot): void {
    const alive = new Set<string>();
    for (const p of snap.projectiles) {
      alive.add(p.id);
      let pv = this.projectiles.get(p.id);
      if (!pv) {
        const img = this.scene.add.image(p.x, p.y, '__DEFAULT').setDepth(500).setVisible(false);
        pv = { img, prevX: p.x, prevY: p.y };
        this.projectiles.set(p.id, pv);
      }

      const dx = p.x - pv.prevX;
      const dy = p.y - pv.prevY;
      const angle = Math.hypot(dx, dy) > 0.5
        ? Math.atan2(dy, dx)
        : Math.atan2(p.targetY - p.y, p.targetX - p.x);
      pv.prevX = p.x;
      pv.prevY = p.y;
      pv.img.setPosition(p.x, p.y);

      if (p.visual === 'arrow') {
        if (this.scene.textures.exists('vec_proj_arrow')) {
          if (pv.img.texture.key !== 'vec_proj_arrow') pv.img.setTexture('vec_proj_arrow').setOrigin(0.5, 0.5);
          pv.img.setScale(0.68 / RIG_SVG_LOAD_SCALE).setRotation(angle + Math.PI * 0.5).setFlipY(false).setVisible(true);
        }
      } else {
        const tex = this.vfx.getProjectileTexture(p.visual, this.animTime);
        if (tex.ready) {
          if (pv.img.texture.key !== tex.key) pv.img.setTexture(tex.key);
          pv.img
            .setOrigin(tex.ox, tex.oy)
            .setScale(tex.scale)
            .setRotation(tex.rotate ? angle : 0)
            .setFlipY(tex.rotate && Math.abs(angle) > Math.PI * 0.5)
            .setVisible(true);
        }
      }
    }

    for (const [id, pv] of this.projectiles) {
      if (!alive.has(id)) {
        pv.img.destroy();
        this.projectiles.delete(id);
      }
    }
  }

  public handleEvents(events: BattleEvent[]): void {
    const { quality, showDamageNumbers } = getSettings();
    const defWord = getLang() === 'vi' ? 'Thủ' : 'DEF';
    const now = this.scene.time.now;

    for (const ev of events) {
      if (ev.type === 'def_damage') {
        gameAudio.playDamageSfx(this.scene, ev.damageType, { hasShield: ev.hasShield, unarmed: ev.unarmed });
        if (quality !== 'low' && now - this.lastHitFxMs > 45) {
          this.lastHitFxMs = now;
          this.vfx.play(ev.isSpecial ? 'FX_HITED_SPECIAL' : 'FX_HITED', ev.x, ev.y + 9, { depth: 515 });
        }
        if (showDamageNumbers) {
          this.spawnFloat(ev.x, ev.y - 22, `-${ev.amount}`, DMG_COLORS[ev.damageType] ?? '#ff6c61', 12);
        }
      } else if (ev.type === 'ranged_fire') {
        gameAudio.playSfx(this.scene, getRangedFireSfx(ev), 0.42);
      } else if (ev.type === 'def_recover') {
        gameAudio.playSfx(this.scene, 'SFX_HOLYBALL', 0.4);
        if (showDamageNumbers) this.spawnFloat(ev.x, ev.y - 26, `+${ev.amount} ${defWord}`, '#6bff97', 11);
      } else if (ev.type === 'spell_cast') {
        gameAudio.playSfx(this.scene, getSpellCastSfx(ev.weaponId, ev.damageType), 0.5);
        this.spawnFloat(ev.x, ev.y - 38, formatBattleEventLabel(ev.label), '#8ce8ff', 11);
        if (ev.vfxId && ev.targetX !== undefined && ev.targetY !== undefined) {
          this.vfx.play(ev.vfxId, ev.targetX, ev.targetY + 9, { team: ev.team, depth: 530 });
        }
      } else if (ev.type === 'splash_impact') {
        const sfx = getVfxSfx(ev.vfxId);
        if (sfx) gameAudio.playSfx(this.scene, sfx, 0.5);
        this.vfx.play(ev.vfxId ?? 'FX_9CASESEXPLOSION', ev.x, ev.y > 0 ? ev.y + 9 : ev.y, { team: ev.team, depth: 525 });
      } else if (ev.type === 'vfx_play') {
        const sfx = getVfxSfx(ev.vfxId);
        if (sfx) gameAudio.playSfx(this.scene, sfx, 0.48);
        this.vfx.play(ev.vfxId, ev.x, ev.y > 0 ? ev.y + 9 : ev.y, { team: ev.team, scale: ev.scale, depth: 525 });
      } else if (ev.type === 'unit_raise') {
        this.deathVisuals.spawnRaiseAnim(ev.kind, ev.team, ev.x, ev.y);
      } else if (ev.type === 'actor_die' && ev.loadout) {
        this.deathVisuals.spawnDeathAnim(ev.loadout, ev.team, ev.x, ev.y, ev.caseWidth, ev.caseHeight);
      }
    }
  }

  private spawnFloat(x: number, y: number, text: string, color: string, size: number): void {
    if (this.activeFloats >= 24) return;
    this.activeFloats += 1;
    let freed = false;
    const dec = () => {
      if (freed) return;
      freed = true;
      this.activeFloats = Math.max(0, this.activeFloats - 1);
    };
    const t = this.scene.add
      .text(x + (Math.random() - 0.5) * 12, y, text, {
        fontFamily: UI_FONT, fontSize: `${size}px`, fontStyle: 'bold',
        color, stroke: '#140f0c', strokeThickness: 3, resolution: 1.5,
      })
      .setOrigin(0.5)
      .setDepth(600);
    t.once('destroy', dec);
    this.scene.tweens.add({
      targets: t, y: y - 22, alpha: 0, duration: 640, ease: 'Cubic.easeOut',
      onComplete: () => { dec(); t.destroy(); },
    });
  }
}

const DMG_COLORS: Record<string, string> = { fire: '#ff9d42', dark: '#c58cff', holy: '#fff08a' };
