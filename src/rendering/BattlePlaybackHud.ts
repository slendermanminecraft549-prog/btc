import Phaser from 'phaser';
import { getStageText, t } from '../i18n';
import type { ActStageDef, PlayerFlagConfig, RoundSnapshot } from '../shared/types';
import { createCampaignEnemyFlag } from '../simulation/economy/FlagManager';
import { createFlagBadge } from './FlagRenderer';
import { createMedievalButton, drawPanel, type MedievalBtn } from './MedievalUi';
import { UI_FONT } from './SwfAssetCatalog';
import { fitTextToWidth, UI_THEME } from './UiTheme';
import { drawFullscreenIcon } from './VectorIcons';
import { toggleBrowserFullscreen } from './ViewportManager';

export interface PlaybackHudCallbacks {
  onPlayOrPause: () => void;
  onSetSpeed: (mult: 1 | 2 | 4) => void;
  onBackToFormation: () => void;
  onConcede: () => void;
  onOpenSettings: () => void;
  onOpenLog: () => void;
}

export class BattlePlaybackHud {
  private readonly titleText: Phaser.GameObjects.Text;
  private readonly playPauseBtn: MedievalBtn;
  private readonly concedeBtn: MedievalBtn;
  private readonly formBtn: MedievalBtn;
  private readonly x1Btn: MedievalBtn;
  private readonly x2Btn: MedievalBtn;
  private readonly x4Btn: MedievalBtn;
  private readonly playerCountText: Phaser.GameObjects.Text;
  private readonly enemyCountText: Phaser.GameObjects.Text;
  private readonly playerBar: Phaser.GameObjects.Rectangle;
  private readonly enemyBar: Phaser.GameObjects.Rectangle;
  private readonly timerText: Phaser.GameObjects.Text;
  private prevPlayerTxt = '';
  private prevEnemyTxt = '';
  private prevTitleTxt = '';
  private prevPlayLabel = '';
  private prevPlayEnabled: boolean | null = null;
  private prevTimerTxt = '';
  private prevSpeedMult = -1;
  private prevPRatio = -1;
  private prevERatio = -1;

  constructor(scene: Phaser.Scene, stage: ActStageDef, callbacks: PlaybackHudCallbacks, playerFlag?: PlayerFlagConfig, enemyFlag?: PlayerFlagConfig) {
    drawPanel(scene, 400, 38, 788, 68, {
      fill: UI_THEME.bgHeader,
      border: UI_THEME.borderGold,
      alpha: 0.96,
      radius: 10,
    }).setDepth(700);

    const stText = getStageText(stage);
    this.titleText = scene.add
      .text(58, 19, stage.id > 0 ? t('camp.stagePrefix', { code: stage.code, name: stText.name }) : stText.name, {
        fontFamily: UI_FONT,
        fontSize: '11.5px',
        fontStyle: 'bold',
        color: UI_THEME.goldText,
        stroke: '#0a0c0f',
        strokeThickness: 2.5,
      })
      .setOrigin(0, 0.5)
      .setDepth(702);
    fitTextToWidth(this.titleText, 144);

    createFlagBadge(scene, 34, 42, 34, playerFlag).setDepth(703);
    scene.add.rectangle(124, 38, 132, 11, 0x0b0d11).setStrokeStyle(1, UI_THEME.borderSlate).setDepth(701);
    this.playerBar = scene.add.rectangle(58, 38, 132, 11, 0x3b8eea).setOrigin(0, 0.5).setDepth(702);
    this.playerCountText = scene.add
      .text(124, 56, '', {
        fontFamily: UI_FONT,
        fontSize: '10.5px',
        fontStyle: 'bold',
        color: '#cbe5ff',
      })
      .setOrigin(0.5)
      .setDepth(702);

    this.concedeBtn = createMedievalButton(
      scene, 232, 38, 68, 32, t('battle.concede'), callbacks.onConcede,
      { variant: 'danger', fontSize: '10.5px' },
    );

    this.playPauseBtn = createMedievalButton(
      scene, 330, 29, 108, 32, t('battle.fight'), callbacks.onPlayOrPause,
      { variant: 'success', fontSize: '12px' },
    );

    this.x1Btn = createMedievalButton(scene, 408, 29, 34, 30, '×1', () => callbacks.onSetSpeed(1), { variant: 'tab', fontSize: '11px' });
    this.x2Btn = createMedievalButton(scene, 446, 29, 34, 30, '×2', () => callbacks.onSetSpeed(2), { variant: 'tab', fontSize: '11px' });
    this.x4Btn = createMedievalButton(scene, 484, 29, 34, 30, '×4', () => callbacks.onSetSpeed(4), { variant: 'tab', fontSize: '11px' });

    this.timerText = scene.add
      .text(392, 57, t('battle.readyCamp'), {
        fontFamily: UI_FONT,
        fontSize: '10px',
        color: UI_THEME.textPrimary,
      })
      .setOrigin(0.5)
      .setDepth(702);

    scene.add.rectangle(584, 22, 120, 11, 0x0b0d11).setStrokeStyle(1, UI_THEME.borderSlate).setDepth(701);
    this.enemyBar = scene.add.rectangle(524, 22, 120, 11, 0xd9453b).setOrigin(0, 0.5).setDepth(702);
    this.enemyCountText = scene.add
      .text(584, 38, '', {
        fontFamily: UI_FONT,
        fontSize: '10.5px',
        fontStyle: 'bold',
        color: '#ffd0ca',
      })
      .setOrigin(0.5)
      .setDepth(702);
    createFlagBadge(scene, 672, 38, 34, enemyFlag ?? createCampaignEnemyFlag(Math.max(1, stage.id))).setDepth(703);

    this.formBtn = createMedievalButton(
      scene, 584, 57, 114, 20, t('battle.editArmy'), callbacks.onBackToFormation,
      { variant: 'secondary', fontSize: '9.5px' },
    );

    const logBtn = createMedievalButton(
      scene, 706, 38, 28, 28, '📜', callbacks.onOpenLog,
      { variant: 'secondary', fontSize: '13px', tooltip: t('battle.logBtn') },
    );

    const optBtn = createMedievalButton(
      scene, 738, 38, 28, 28, '⚙', callbacks.onOpenSettings,
      { variant: 'secondary', fontSize: '13px', tooltip: t('nav.settings') },
    );

    const fullBtn = createMedievalButton(
      scene, 770, 38, 28, 28, '', () => toggleBrowserFullscreen(),
      { variant: 'secondary', tooltip: t('nav.fullscreen') },
    );
    const fullIcon = drawFullscreenIcon(scene, 770, 38).setDepth(705);

    [this.concedeBtn, this.playPauseBtn, this.x1Btn, this.x2Btn, this.x4Btn, this.formBtn, logBtn, optBtn, fullBtn].forEach((b) =>
      b.container.setDepth(704),
    );
    void fullIcon;
  }

  public refreshLocale(stage: ActStageDef): void {
    const stText = getStageText(stage);
    const nextTitle = stage.id > 0 ? t('camp.stagePrefix', { code: stage.code, name: stText.name }) : stText.name;
    this.titleText.setText(nextTitle);
    fitTextToWidth(this.titleText, 144);
    this.prevTitleTxt = nextTitle;
    this.concedeBtn.setText(t('battle.concede'));
    this.formBtn.setText(t('battle.editArmy'));
    this.prevPlayLabel = '';
    this.prevTimerTxt = '';
  }

  public sync(snap: RoundSnapshot, paused: boolean, speedMult: number): void {
    const pRatio = snap.playerTotal > 0 ? snap.playerAlive / snap.playerTotal : 0;
    const eRatio = snap.enemyTotal > 0 ? snap.enemyAlive / snap.enemyTotal : 0;

    if (pRatio !== this.prevPRatio) {
      this.prevPRatio = pRatio;
      this.playerBar.setDisplaySize(132 * pRatio, 11);
    }
    if (eRatio !== this.prevERatio) {
      this.prevERatio = eRatio;
      this.enemyBar.setDisplaySize(120 * eRatio, 11);
    }

    const pTxt = t('battle.playerCount', { alive: snap.playerAlive, total: snap.playerTotal });
    if (pTxt !== this.prevPlayerTxt) {
      this.prevPlayerTxt = pTxt;
      this.playerCountText.setText(pTxt);
    }
    const eTxt = t('battle.enemyCount', { alive: snap.enemyAlive, total: snap.enemyTotal });
    if (eTxt !== this.prevEnemyTxt) {
      this.prevEnemyTxt = eTxt;
      this.enemyCountText.setText(eTxt);
    }

    if (speedMult !== this.prevSpeedMult) {
      this.prevSpeedMult = speedMult;
      this.x1Btn.setActive(speedMult === 1);
      this.x2Btn.setActive(speedMult === 2);
      this.x4Btn.setActive(speedMult === 4);
    }

    if (snap.isSurvival && snap.survivalWave) {
      const suffix = snap.survivalEndless ? t('battle.survEndlessTag') : '20';
      const titleStr = t('battle.survTitle', { wave: snap.survivalWave, suffix });
      if (titleStr !== this.prevTitleTxt) {
        this.prevTitleTxt = titleStr;
        this.titleText.setText(titleStr);
        fitTextToWidth(this.titleText, 144);
      }
    }

    let nextEnabled = false;
    let nextLabel = t('battle.ended');
    let nextTimer = this.prevTimerTxt;

    if (snap.phase === 'ready') {
      nextEnabled = true;
      nextLabel = t('battle.fight');
      nextTimer = snap.isSurvival ? t('battle.readySurv') : t('battle.readyCamp');
    } else if (snap.phase === 'running') {
      nextEnabled = true;
      nextLabel = paused ? t('battle.resume') : t('battle.pause');
      const m = Math.floor(snap.elapsedSec / 60).toString().padStart(2, '0');
      const s = Math.floor(snap.elapsedSec % 60).toString().padStart(2, '0');
      const time = `${m}:${s}`;
      nextTimer = snap.isSurvival
        ? t('battle.runSurv', { wave: snap.survivalWave ?? 1, time })
        : t('battle.runCamp', { time });
    }

    if (nextEnabled !== this.prevPlayEnabled) {
      this.prevPlayEnabled = nextEnabled;
      this.playPauseBtn.setEnabled(nextEnabled);
    }
    if (nextLabel !== this.prevPlayLabel) {
      this.prevPlayLabel = nextLabel;
      this.playPauseBtn.setText(nextLabel);
    }
    if (nextTimer !== this.prevTimerTxt) {
      this.prevTimerTxt = nextTimer;
      this.timerText.setText(nextTimer);
    }
  }
}
