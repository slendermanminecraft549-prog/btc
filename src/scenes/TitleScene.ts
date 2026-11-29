import Phaser from 'phaser';
import { t } from '../i18n';
import { gameAudio } from '../rendering/AudioManager';
import { createMedievalButton, drawPanel } from '../rendering/MedievalUi';
import { openSettingsModal, reopenSettingsAfterRestart } from '../rendering/settings/SettingsModal';
import { UI_FONT } from '../rendering/SwfAssetCatalog';
import { UI_THEME } from '../rendering/UiTheme';
import {
  computePhysicalViewport,
  drawFullBleedBackground,
  isBrowserFullscreen,
  toggleBrowserFullscreen,
} from '../rendering/ViewportManager';
import type { CampaignManager } from '../simulation/economy/CampaignManager';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super({ key: 'TitleScene' });
  }

  public create(): void {
    const campaign = this.registry.get('campaign') as CampaignManager;
    const save = campaign.getSave();
    const hasProgress = save.completedStages.length > 0 || save.units.length > 1 || save.gold !== 120;
    gameAudio.playMusic(this, 'MUSIC_INTERFACES', 0.32);

    drawFullBleedBackground(this, 'bg_title', 0x0e1014, 0.28, 0x090b0e);
    if (this.textures.exists('bg_flames')) {
      const flames = this.add.image(400, 600, 'bg_flames').setOrigin(0.5, 1).setAlpha(0.65).setDepth(-18);
      const fitFlames = () => {
        if (!flames.active) return;
        const vp = computePhysicalViewport();
        flames.displayWidth = Math.max(800, Math.ceil(vp.worldW + 16));
        flames.y = Math.max(600, Math.ceil(300 + vp.worldH * 0.5 + 8));
      };
      fitFlames();
      this.events.on('viewport-resized', fitFlames);
      this.events.once('shutdown', () => this.events.off('viewport-resized', fitFlames));
      this.tweens.add({
        targets: flames,
        alpha: 0.85,
        duration: 1500,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    const fullBtn = createMedievalButton(
      this,
      92,
      26,
      152,
      30,
      isBrowserFullscreen() ? t('title.fullscreenExit') : t('title.fullscreen'),
      () => {
        toggleBrowserFullscreen();
        this.time.delayedCall(120, () => {
          if (fullBtn.label.active) {
            fullBtn.setText(isBrowserFullscreen() ? t('title.fullscreenExit') : t('title.fullscreen'));
          }
        });
      },
      { variant: 'secondary', fontSize: '11px' },
    );

    const muteBtn = createMedievalButton(
      this,
      714,
      26,
      140,
      30,
      gameAudio.isAnyAudioOn() ? t('title.soundOn') : t('title.soundOff'),
      () => {
        const on = gameAudio.toggleMasterAudio(this);
        muteBtn.setText(on ? t('title.soundOn') : t('title.soundOff'));
      },
      { variant: 'secondary', fontSize: '11px' },
    );

    this.add
      .text(400, 78, t('title.main'), {
        fontFamily: UI_FONT,
        fontSize: '54px',
        fontStyle: 'bold',
        color: UI_THEME.goldText,
        stroke: '#160d08',
        strokeThickness: 8,
      })
      .setOrigin(0.5);

    this.add
      .text(400, 132, t('title.sub'), {
        fontFamily: UI_FONT,
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#ebdcc2',
        stroke: '#120d0a',
        strokeThickness: 4,
        letterSpacing: 6,
      })
      .setOrigin(0.5);

    this.add
      .text(400, 174, t('title.tagline'), {
        fontFamily: UI_FONT,
        fontSize: '12.5px',
        fontStyle: 'bold',
        color: '#ffe8a8',
        stroke: '#120b08',
        strokeThickness: 3.5,
      })
      .setOrigin(0.5);

    drawPanel(this, 400, 354, 360, 266, {
      fill: UI_THEME.bgPanel,
      border: UI_THEME.borderGold,
      alpha: 0.94,
      radius: 12,
      rivets: true,
    });

    createMedievalButton(
      this,
      400,
      258,
      312,
      44,
      hasProgress ? t('title.continue') : t('title.start'),
      () => this.scene.start('CampaignScene'),
      { variant: 'primary', fontSize: '15px' },
    );

    createMedievalButton(
      this,
      319,
      310,
      150,
      38,
      t('title.survivalShort'),
      () => this.scene.start('SurvivalSelectScene'),
      { variant: 'danger', fontSize: '12px' },
    );

    createMedievalButton(
      this,
      481,
      310,
      150,
      38,
      t('title.arena'),
      () => this.scene.start('BattleSelectionScene'),
      { variant: 'secondary', fontSize: '12px' },
    );

    createMedievalButton(
      this,
      400,
      358,
      312,
      36,
      t('title.army'),
      () => this.scene.start('ArmyFormationScene'),
      { variant: 'secondary', fontSize: '12.5px' },
    );

    createMedievalButton(
      this,
      400,
      402,
      312,
      36,
      t('title.shop'),
      () => this.scene.start('BoosterShopScene'),
      { variant: 'secondary', fontSize: '12.5px' },
    );

    createMedievalButton(
      this,
      400,
      446,
      312,
      36,
      t('title.settings'),
      () =>
        openSettingsModal(this, {
          onLanguageChanged: () =>
            reopenSettingsAfterRestart(this, {
              onLanguageChanged: () => reopenSettingsAfterRestart(this),
            }),
        }),
      { variant: 'secondary', fontSize: '12.5px' },
    );

    drawPanel(this, 400, 548, 690, 32, {
      fill: 0x0d1015,
      border: UI_THEME.borderSlate,
      alpha: 0.85,
      radius: 6,
      accentTop: false,
    });
    this.add
      .text(400, 548, t('title.footerHint'), {
        fontFamily: UI_FONT,
        fontSize: '11.5px',
        fontStyle: 'bold',
        color: UI_THEME.textPrimary,
        align: 'center',
      })
      .setOrigin(0.5);
  }
}
