import Phaser from 'phaser';
import { t } from '../i18n';
import { ensureSvgBatchLoaded, isSceneLive } from '../rendering/DynamicSvgLoader';
import { preloadRarityFrames } from '../rendering/RarityFrameCatalog';
import { buildAllItemIconSvgList, SWF_AUDIO_FILES, SWF_BACKGROUNDS, UI_FONT } from '../rendering/SwfAssetCatalog';
import { elementIconKey, SWF_ELEMENT_ICONS } from '../rendering/SwfStageIcons';
import { preloadUiChrome } from '../rendering/SwfUiChrome';
import { applyCameraHiDpi, drawFullBleedBackground } from '../rendering/ViewportManager';
import { ALL_DAMAGE_TYPES } from '../shared/types';
import { SaveManager } from '../simulation/economy/SaveManager';

const BOOT_SFX_KEYS = ['SFX_ONCLICK', 'SFX_ROLLOVER', 'SFX_EQUIPITEM'] as const;
const PRELOAD_WEIGHT = 0.4;

export class BootScene extends Phaser.Scene {
  private statusTxt!: Phaser.GameObjects.Text;
  private progressFill!: Phaser.GameObjects.Rectangle;

  constructor() {
    super({ key: 'BootScene' });
  }

  private setOverallProgress(pct: number): void {
    const clamped = Math.max(0, Math.min(1, pct));
    this.progressFill?.setDisplaySize(416 * clamped, 18);
    this.statusTxt?.setText(t('boot.loadingPct', { pct: Math.round(clamped * 100) }));
  }

  public preload(): void {
    applyCameraHiDpi(this);
    drawFullBleedBackground(this, '__NONE__', 0x161113, 0);

    this.add
      .text(400, 232, 'COMMAND HORIZON', {
        fontFamily: UI_FONT,
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#f5d27a',
      })
      .setOrigin(0.5);

    this.statusTxt = this.add
      .text(400, 276, t('boot.loading'), {
        fontFamily: UI_FONT,
        fontSize: '14px',
        color: '#dfd2bc',
      })
      .setOrigin(0.5);

    this.add.rectangle(400, 316, 420, 22, 0x2a201b).setStrokeStyle(2, 0xc49c54);
    this.progressFill = this.add.rectangle(192, 316, 0, 18, 0xd9a13b).setOrigin(0, 0.5);

    this.load.on('progress', (pct: number) => {
      this.setOverallProgress(pct * PRELOAD_WEIGHT);
    });

    this.load.json('rig_data', 'assets/rig_data.json');
    this.load.json('vfx_manifest', 'assets/vfx_manifest.json');
    this.load.json('siege_anims', 'assets/siege_anims.json');
    this.load.image('bg_title', SWF_BACKGROUNDS.bg_title);
    this.load.image('bg_flames', SWF_BACKGROUNDS.bg_flames);
    for (const dt of ALL_DAMAGE_TYPES) this.load.image(elementIconKey(dt), SWF_ELEMENT_ICONS[dt]);
    for (const sfxKey of BOOT_SFX_KEYS) this.load.audio(sfxKey, SWF_AUDIO_FILES[sfxKey]);
    preloadUiChrome(this);
    preloadRarityFrames(this);
  }

  public create(): void {
    const campaign = SaveManager.load();
    this.registry.set('campaign', campaign);
    this.setOverallProgress(PRELOAD_WEIGHT);

    const itemIcons = buildAllItemIconSvgList();
    const ready = ensureSvgBatchLoaded(
      this,
      itemIcons,
      () => {
        if (isSceneLive(this)) this.scene.start('TitleScene');
      },
      (loaded, total) => {
        const iconPct = total > 0 ? loaded / total : 1;
        this.setOverallProgress(PRELOAD_WEIGHT + iconPct * (1 - PRELOAD_WEIGHT));
      },
    );
    if (ready) this.scene.start('TitleScene');
  }
}
