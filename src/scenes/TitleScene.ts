import Phaser from 'phaser';
import { t } from '../i18n';
import { gameAudio } from '../rendering/AudioManager';
import { createMedievalButton, drawPanel } from '../rendering/MedievalUi';
import { openSettingsModal, reopenSettingsAfterRestart } from '../rendering/settings/SettingsModal';
import { UI_FONT } from '../rendering/SwfAssetCatalog';
import { UI_THEME } from '../rendering/UiTheme';
import { drawFullscreenIcon, drawSpeakerIcon, redrawSpeakerIcon } from '../rendering/VectorIcons';
import {
  computePhysicalViewport,
  drawFullBleedBackground,
  isBrowserFullscreen,
  toggleBrowserFullscreen,
} from '../rendering/ViewportManager';
import type { CampaignManager } from '../simulation/economy/CampaignManager';

function createCornerIconButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  icon: Phaser.GameObjects.Graphics,
  onClick: () => void,
): void {
  const bg = scene.add.graphics();
  const drawBg = (hover: boolean) => {
    bg.clear();
    bg.fillStyle(hover ? UI_THEME.accentSecondaryHover : UI_THEME.bgPanel, 0.88);
    bg.fillRoundedRect(-17, -17, 34, 34, 8);
    bg.lineStyle(1.2, hover ? UI_THEME.borderGold : UI_THEME.borderSlate, 0.9);
    bg.strokeRoundedRect(-17, -17, 34, 34, 8);
  };
  drawBg(false);

  const btn = scene.add.container(x, y, [bg, icon]).setSize(34, 34).setInteractive({ useHandCursor: true });
  btn.on('pointerover', () => {
    drawBg(true);
    gameAudio.playSfx(scene, 'SFX_ROLLOVER', 0.16);
  });
  btn.on('pointerout', () => {
    drawBg(false);
    btn.setScale(1);
  });
  btn.on('pointerdown', () => btn.setScale(0.94));
  btn.on('pointerup', () => {
    btn.setScale(1);
    gameAudio.playSfx(scene, 'SFX_ONCLICK', 0.4);
    onClick();
  });
}

export class TitleScene extends Phaser.Scene {
  constructor() {
    super({ key: 'TitleScene' });
  }

  public create(): void {
    const campaign = this.registry.get('campaign') as CampaignManager;
    const save = campaign.getSave();
    const hasProgress = save.completedStages.length > 0 || save.units.length > 1 || save.gold !== 120;
    gameAudio.playMusic(this, 'MUSIC_INTERFACES', 0.32);

    drawFullBleedBackground(this, 'bg_title', 0x0e1014, 0.36, 0x090b0e);
    this.createFlamesBackdrop();
    this.createTopUtilities();
    this.createTitleHeader();
    this.createMenuCard(hasProgress);
  }

  private createFlamesBackdrop(): void {
    if (!this.textures.exists('bg_flames')) return;
    const flames = this.add.image(400, 600, 'bg_flames').setOrigin(0.5, 1).setAlpha(0.55).setDepth(-18);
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
      alpha: 0.78,
      duration: 1600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private createTopUtilities(): void {
    const speakerIcon = drawSpeakerIcon(this, 0, 0, gameAudio.isAnyAudioOn());
    createCornerIconButton(this, 728, 28, speakerIcon, () => {
      const on = gameAudio.toggleMasterAudio(this);
      redrawSpeakerIcon(speakerIcon, on);
    });

    const fsIcon = drawFullscreenIcon(this, 0, 0);
    createCornerIconButton(this, 770, 28, fsIcon, () => {
      toggleBrowserFullscreen();
      this.time.delayedCall(120, () => {
        if (fsIcon.active) {
          fsIcon.setAlpha(isBrowserFullscreen() ? 0.75 : 1);
        }
      });
    });
  }

  private createTitleHeader(): void {
    this.add
      .text(400, 132, t('title.main'), {
        fontFamily: UI_FONT,
        fontSize: '48px',
        fontStyle: 'bold',
        color: UI_THEME.goldText,
        stroke: '#140c07',
        strokeThickness: 7,
        letterSpacing: 3,
      })
      .setOrigin(0.5);

    const accent = this.add.graphics();
    accent.lineStyle(1.5, UI_THEME.borderGold, 0.75);
    accent.lineBetween(290, 174, 386, 174);
    accent.lineBetween(414, 174, 510, 174);
    accent.fillStyle(UI_THEME.borderGoldBright, 0.9);
    accent.fillPoints(
      [
        new Phaser.Geom.Point(400, 169),
        new Phaser.Geom.Point(405, 174),
        new Phaser.Geom.Point(400, 179),
        new Phaser.Geom.Point(395, 174),
      ],
      true,
    );
  }

  private createMenuCard(hasProgress: boolean): void {
    drawPanel(this, 400, 340, 368, 236, {
      fill: UI_THEME.bgPanel,
      border: UI_THEME.borderGold,
      alpha: 0.92,
      radius: 12,
      rivets: false,
    });

    createMedievalButton(
      this,
      400,
      264,
      324,
      46,
      hasProgress ? t('title.continue') : t('title.start'),
      () => this.scene.start('CampaignScene'),
      { variant: 'primary', fontSize: '15px', radius: 8 },
    );

    createMedievalButton(
      this,
      316,
      318,
      156,
      38,
      t('title.survivalShort'),
      () => this.scene.start('SurvivalSelectScene'),
      { variant: 'danger', fontSize: '12px', radius: 7 },
    );

    createMedievalButton(
      this,
      484,
      318,
      156,
      38,
      t('title.arena'),
      () => this.scene.start('BattleSelectionScene'),
      { variant: 'secondary', fontSize: '12px', radius: 7 },
    );

    createMedievalButton(
      this,
      316,
      364,
      156,
      38,
      t('title.army'),
      () => this.scene.start('ArmyFormationScene'),
      { variant: 'secondary', fontSize: '12px', radius: 7 },
    );

    createMedievalButton(
      this,
      484,
      364,
      156,
      38,
      t('title.shop'),
      () => this.scene.start('BoosterShopScene'),
      { variant: 'secondary', fontSize: '12px', radius: 7 },
    );

    createMedievalButton(
      this,
      400,
      416,
      324,
      36,
      t('title.settings'),
      () =>
        openSettingsModal(this, {
          onLanguageChanged: () =>
            reopenSettingsAfterRestart(this, {
              onLanguageChanged: () => reopenSettingsAfterRestart(this),
            }),
        }),
      { variant: 'tab', fontSize: '12px', radius: 7 },
    );
  }
}
