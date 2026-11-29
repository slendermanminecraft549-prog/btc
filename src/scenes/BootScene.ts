import Phaser from 'phaser';
import { t } from '../i18n';
import { SWF_AUDIO_FILES, SWF_BACKGROUNDS, UI_FONT } from '../rendering/SwfAssetCatalog';
import { elementIconKey, SWF_ELEMENT_ICONS } from '../rendering/SwfStageIcons';
import { preloadRarityFrames } from '../rendering/RarityFrameCatalog';
import { preloadUiChrome } from '../rendering/SwfUiChrome';
import { applyCameraHiDpi, drawFullBleedBackground } from '../rendering/ViewportManager';
import { ALL_DAMAGE_TYPES } from '../shared/types';
import { SaveManager } from '../simulation/economy/SaveManager';

const BOOT_SFX_KEYS = ['SFX_ONCLICK', 'SFX_ROLLOVER', 'SFX_EQUIPITEM'] as const;

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  public preload(): void {
    applyCameraHiDpi(this);
    drawFullBleedBackground(this, '__NONE__', 0x161113, 0);

    this.add
      .text(400, 232, 'BATTLE CRY: AGE OF MYTHS', {
        fontFamily: UI_FONT,
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#f5d27a',
      })
      .setOrigin(0.5);

    const statusTxt = this.add
      .text(400, 276, t('boot.loading'), {
        fontFamily: UI_FONT,
        fontSize: '14px',
        color: '#dfd2bc',
      })
      .setOrigin(0.5);

    this.add.rectangle(400, 316, 420, 22, 0x2a201b).setStrokeStyle(2, 0xc49c54);
    const fill = this.add.rectangle(192, 316, 0, 18, 0xd9a13b).setOrigin(0, 0.5);

    this.load.on('progress', (pct: number) => {
      fill.setDisplaySize(416 * pct, 18);
      statusTxt.setText(t('boot.loadingPct', { pct: Math.round(pct * 100) }));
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
    this.scene.start('TitleScene');
  }
}
