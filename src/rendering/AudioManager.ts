import Phaser from 'phaser';
import { getSettings, subscribeSettings, updateSettings } from '../shared/settings';
import type { DamageType } from '../shared/types';
import { isSceneLive } from './DynamicSvgLoader';
import { SWF_AUDIO_FILES } from './SwfAssetCatalog';

export type MusicKey =
  | 'MUSIC_INTERFACES'
  | 'MUSIC_UI_ARMY'
  | 'MUSIC_INGAME_1'
  | 'MUSIC_INGAME_2'
  | 'MUSIC_INGAME_3'
  | 'MUSIC_INGAME_4';

export type SfxKey =
  | 'SFX_ONCLICK' | 'SFX_ROLLOVER' | 'SFX_EQUIPITEM' | 'SFX_CASH' | 'SFX_LETTER'
  | 'SFX_BOW' | 'SFX_BOWHIT' | 'SFX_PISTOL' | 'SFX_MUSKET' | 'SFX_CANNON' | 'SFX_CATAPULT'
  | 'SFX_BALLISTASHOOT' | 'SFX_BEHEMOTHATTACK' | 'SFX_BEHEMOTHMOVE' | 'SFX_STEAMCHARIOTATTACK'
  | 'SFX_GIANTFLAMER' | 'SFX_WARMACHINEMOVE' | 'SFX_HORSEWALK' | 'SFX_ARMYWALK' | 'SFX_MELEELOOP'
  | 'SFX_PUNCH' | 'SFX_PUNCH1' | 'SFX_IMPACT1' | 'SFX_IMPACT2' | 'SFX_IMPACT3' | 'SFX_IMPACT4'
  | 'SFX_SHIELDIMPACT' | 'SFX_SHIELDIMPACT1' | 'SFX_KAMIKAZE_EXPLOSION' | 'SFX_SPELLPROJECTILE'
  | 'SFX_FIREBLASTSTAFF' | 'SFX_FROSTBITESTAFF' | 'SFX_THUNDERSTORMSTAFF' | 'SFX_HOLYBALL' | 'SFX_DARK'
  | 'SFX_ACIDRAINSTAFF' | 'SFX_ARMAGEDDONSTAFF' | 'SFX_AZARATIUSAXE' | 'SFX_BLAZINGSTAFF'
  | 'SFX_BOLTHAMMER' | 'SFX_FROSTAXE' | 'SFX_ICESTORM' | 'SFX_IMARAIL'
  | 'SFX_LIGHTNINGSTAFF' | 'SFX_LIGHTNINGSTAFF_2' | 'SFX_OKKORAZ' | 'SFX_PLAGUESPIKE'
  | 'SFX_PYROBLADE' | 'SFX_SOLARSTAFF' | 'SFX_UNTMORI' | 'SFX_VASSPOTANAXSTAFF'
  | 'SFX_XONAXSTAFF' | 'SFX_YASURSTAFF' | 'SFX_ZAMAROTH'
  | 'STINGER_WIN' | 'STINGER_LOSE';

export class AudioManager {
  private currentMusicKey: MusicKey | null = null;
  private musicEl: HTMLAudioElement | null = null;
  private loopSfx: Phaser.Sound.BaseSound | null = null;
  private loopSfxKey: SfxKey | null = null;
  private loopSfxBaseVol = 0.25;
  private unlockBound = false;
  private baseMusicVolume = 0.35;
  private lastImpactMs = 0;
  private readonly loadingSfx = new Set<string>();

  constructor() {
    subscribeSettings(() => this.applySettingsToActiveAudio());
  }

  public isMuted(): boolean {
    const s = getSettings();
    return !s.soundOn && !s.musicOn;
  }

  public isAnyAudioOn(): boolean {
    const s = getSettings();
    return s.soundOn || s.musicOn;
  }

  public toggleMute(scene: Phaser.Scene): boolean {
    return !this.toggleMasterAudio(scene);
  }

  public toggleMasterAudio(scene: Phaser.Scene): boolean {
    const turnOn = !this.isAnyAudioOn();
    updateSettings({ soundOn: turnOn, musicOn: turnOn });
    this.applySettingsToActiveAudio(scene);
    return turnOn;
  }

  public applySettingsToActiveAudio(scene?: Phaser.Scene): void {
    const s = getSettings();
    const targetVol = s.musicOn ? Math.min(1, Math.max(0, this.baseMusicVolume * s.musicVolume)) : 0;
    if (this.musicEl) {
      this.musicEl.volume = targetVol;
      this.musicEl.muted = !s.musicOn || s.musicVolume <= 0;
      if (!this.musicEl.muted && this.currentMusicKey && this.musicEl.paused) {
        this.musicEl.play().catch(() => this.bindAutoplayUnlock());
      }
    }
    if (scene?.sound) {
      scene.sound.mute = !s.soundOn && !s.musicOn;
    }
    if (!s.soundOn || s.soundVolume <= 0) {
      this.stopLoopSfx();
    } else if (this.loopSfx && 'setVolume' in this.loopSfx) {
      (this.loopSfx as Phaser.Sound.WebAudioSound | Phaser.Sound.HTML5AudioSound).setVolume(
        this.loopSfxBaseVol * s.soundVolume,
      );
    }
  }

  private bindAutoplayUnlock(): void {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    const resume = () => {
      this.unlockBound = false;
      window.removeEventListener('pointerdown', resume);
      window.removeEventListener('keydown', resume);
      const s = getSettings();
      if (this.musicEl && this.currentMusicKey && s.musicOn && s.musicVolume > 0 && this.musicEl.paused) {
        void this.musicEl.play().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', resume, { once: true });
    window.addEventListener('keydown', resume, { once: true });
  }

  public playMusic(_scene: Phaser.Scene, key: MusicKey, volume = 0.35): void {
    this.baseMusicVolume = volume;
    const url = SWF_AUDIO_FILES[key];
    if (!url || typeof Audio === 'undefined') return;

    if (this.currentMusicKey === key && this.musicEl) {
      this.applySettingsToActiveAudio(_scene);
      return;
    }

    if (!this.musicEl) {
      this.musicEl = new Audio();
      this.musicEl.loop = true;
      this.musicEl.preload = 'auto';
    }

    this.currentMusicKey = key;
    this.musicEl.src = url;
    this.applySettingsToActiveAudio(_scene);
    const s = getSettings();
    if (s.musicOn && s.musicVolume > 0) {
      this.musicEl.play().catch(() => this.bindAutoplayUnlock());
    }
  }

  public stopMusic(): void {
    this.currentMusicKey = null;
    if (this.musicEl) {
      this.musicEl.pause();
      try {
        this.musicEl.currentTime = 0;
      } catch {
        // Ignore if media not yet loaded
      }
    }
  }

  public preloadBattleSfx(scene: Phaser.Scene): void {
    if (!isSceneLive(scene)) return;
    let queued = false;
    for (const [key, url] of Object.entries(SWF_AUDIO_FILES)) {
      if (key.startsWith('MUSIC_')) continue;
      if (scene.cache.audio.exists(key) || this.loadingSfx.has(key)) continue;
      this.loadingSfx.add(key);
      scene.load.audio(key, url);
      scene.load.once(`filecomplete-audio-${key}`, () => {
        this.loadingSfx.delete(key);
      });
      queued = true;
    }
    if (queued && !scene.load.isLoading()) {
      scene.load.once('complete', () => this.loadingSfx.clear());
      scene.events.once('shutdown', () => this.loadingSfx.clear());
      scene.load.start();
    }
  }

  public playSfx(scene: Phaser.Scene, key: SfxKey, volume = 0.5): void {
    const s = getSettings();
    if (!s.soundOn || s.soundVolume <= 0) return;
    if (scene.cache.audio.exists(key)) {
      scene.sound.play(key, { volume: volume * s.soundVolume });
      return;
    }
    const url = SWF_AUDIO_FILES[key];
    if (!url || this.loadingSfx.has(key) || !isSceneLive(scene)) return;
    this.loadingSfx.add(key);
    scene.load.audio(key, url);
    scene.load.once(`filecomplete-audio-${key}`, () => {
      this.loadingSfx.delete(key);
    });
    if (!scene.load.isLoading()) {
      scene.load.once('complete', () => this.loadingSfx.clear());
      scene.events.once('shutdown', () => this.loadingSfx.clear());
      scene.load.start();
    }
  }

  public startLoopSfx(scene: Phaser.Scene, key: SfxKey, volume = 0.25): void {
    const s = getSettings();
    if (!s.soundOn || s.soundVolume <= 0 || !isSceneLive(scene)) return;
    if (this.loopSfx && this.loopSfxKey === key && this.loopSfx.isPlaying) return;
    this.stopLoopSfx();
    if (!scene.cache.audio.exists(key)) {
      this.playSfx(scene, key, 0);
      return;
    }
    this.loopSfxKey = key;
    this.loopSfxBaseVol = volume;
    this.loopSfx = scene.sound.add(key, { loop: true, volume: volume * s.soundVolume });
    this.loopSfx.play();
    scene.events.once('shutdown', () => this.stopLoopSfx());
  }

  public stopLoopSfx(): void {
    if (this.loopSfx) {
      try {
        this.loopSfx.stop();
        this.loopSfx.destroy();
      } catch {
        // Ignore if scene already torn down
      }
      this.loopSfx = null;
      this.loopSfxKey = null;
    }
  }

  public playDamageSfx(
    scene: Phaser.Scene,
    damageType: DamageType,
    opts?: { hasShield?: boolean; unarmed?: boolean },
  ): void {
    const now = scene.time.now;
    if (now - this.lastImpactMs < 110) return;
    this.lastImpactMs = now;

    if (damageType === 'fire') {
      this.playSfx(scene, 'SFX_FIREBLASTSTAFF', 0.45);
    } else if (damageType === 'ice') {
      this.playSfx(scene, 'SFX_FROSTBITESTAFF', 0.45);
    } else if (damageType === 'thunder') {
      this.playSfx(scene, 'SFX_THUNDERSTORMSTAFF', 0.45);
    } else if (damageType === 'holy') {
      this.playSfx(scene, 'SFX_HOLYBALL', 0.45);
    } else if (damageType === 'dark') {
      this.playSfx(scene, 'SFX_DARK', 0.45);
    } else if (damageType === 'explosion') {
      this.playSfx(scene, 'SFX_CANNON', 0.5);
    } else if (damageType === 'pierce') {
      this.playSfx(scene, 'SFX_BOWHIT', 0.35);
    } else if (opts?.hasShield) {
      const shieldPool: SfxKey[] = ['SFX_SHIELDIMPACT', 'SFX_SHIELDIMPACT1'];
      this.playSfx(scene, shieldPool[Math.floor(Math.random() * shieldPool.length)], 0.38);
    } else if (opts?.unarmed) {
      const punchPool: SfxKey[] = ['SFX_PUNCH', 'SFX_PUNCH1'];
      this.playSfx(scene, punchPool[Math.floor(Math.random() * punchPool.length)], 0.38);
    } else {
      const pool: SfxKey[] = ['SFX_IMPACT1', 'SFX_IMPACT2', 'SFX_IMPACT3', 'SFX_IMPACT4'];
      const pick = pool[Math.floor(Math.random() * pool.length)];
      this.playSfx(scene, pick, 0.35);
    }
  }
}

export const gameAudio = new AudioManager();
