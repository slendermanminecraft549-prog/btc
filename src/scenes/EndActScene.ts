import Phaser from 'phaser';
import {
  getCampaignEpilogue,
  getCampaignStage,
  getNextStageInChapter,
} from '../data/campaign.data';
import { getLang, getStageText, t } from '../i18n';
import { gameAudio } from '../rendering/AudioManager';
import { ensureImageTexture, ensureSvgTexture, isSceneLive, releaseTexture } from '../rendering/DynamicSvgLoader';
import { createMedievalButton, drawParchmentPanel } from '../rendering/MedievalUi';
import { UI_FONT } from '../rendering/SwfAssetCatalog';
import { drawFullBleedBackground } from '../rendering/ViewportManager';
import type { ActStageDef } from '../shared/types';

interface EndActSceneInit {
  stageId?: number;
  endActFrame?: number;
}

export class EndActScene extends Phaser.Scene {
  private stage!: ActStageDef;
  private frameNum = 1;
  private artContainer!: Phaser.GameObjects.Container;
  private loadedArtKeys: string[] = [];

  constructor() {
    super({ key: 'EndActScene' });
  }

  public init(data?: EndActSceneInit): void {
    this.stage = getCampaignStage(data?.stageId ?? 9);
    this.frameNum = data?.endActFrame ?? this.stage.endActFrame ?? 1;
    this.loadedArtKeys = [];
  }

  public create(): void {
    this.events.once('shutdown', () => {
      const keys = [...this.loadedArtKeys];
      if (keys.length > 0) queueMicrotask(() => keys.forEach((k) => releaseTexture(this, k)));
    });
    gameAudio.stopMusic();
    gameAudio.playSfx(this, 'STINGER_WIN', 0.6);
    drawFullBleedBackground(this, 'bg_stone_ui', 0x16100c, 0.6, 0x140e0b);

    this.artContainer = this.add.container(0, 0);
    this.loadEndActVisual();

    const stText = getStageText(this.stage);
    const isChapterDone =
      (this.stage.chapter === 1 && this.stage.act === 3) ||
      this.stage.chapter === 2 ||
      this.stage.chapter === 3;

    const headerTitle = isChapterDone
      ? t('endAct.chapterCleared', {
          ch: this.stage.chapter,
          name: t(`camp.chapter${this.stage.chapter}Title`),
        })
      : t('endAct.actCleared', { ch: this.stage.chapter, act: this.stage.act });

    drawParchmentPanel(this, 610, 62, 344, 52, 0x241913, 0xffe082, 0.94).setDepth(20);
    this.add
      .text(610, 62, headerTitle, {
        fontFamily: UI_FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffdf6b',
        align: 'center',
        wordWrap: { width: 324 },
      })
      .setOrigin(0.5)
      .setDepth(21);

    const epilogueText = getCampaignEpilogue(getLang());
    const epilogue =
      this.stage.chapter === 1 &&
      this.stage.act === 3 &&
      epilogueText &&
      epilogueText !== stText.endStory
        ? `${stText.endStory}\n\n${epilogueText}`
        : stText.endStory;

    drawParchmentPanel(this, 610, 294, 344, 386, 0x19120e, 0xc9a155, 0.92).setDepth(20);
    this.add
      .text(610, 286, epilogue, {
        fontFamily: UI_FONT,
        fontSize: '12px',
        lineSpacing: 4,
        color: '#f2e5ce',
        align: 'center',
        wordWrap: { width: 316 },
      })
      .setOrigin(0.5)
      .setDepth(21);

    if (!isChapterDone) {
      this.add
        .text(610, 466, t('endAct.unlockNextAct', { act: this.stage.act + 1 }), {
          fontFamily: UI_FONT,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#8cf5a0',
        })
        .setOrigin(0.5)
        .setDepth(21);
    }

    const nextStage = getNextStageInChapter(this.stage);
    const contBtn = createMedievalButton(
      this,
      610,
      534,
      200,
      48,
      t('endAct.continue'),
      () => {
        const target = nextStage ?? this.stage;
        this.scene.start('CampaignScene', {
          chapter: target.chapter,
          act: target.act,
          stageId: target.id,
        });
      },
      { bg: 0x783a1d, hover: 0xa14e27, fontSize: '15px' },
    );
    contBtn.container.setDepth(25);

    this.scheduleStormBursts();
  }

  private loadEndActVisual(): void {
    if (this.frameNum === 4) {
      this.loadedArtKeys.push('endact_4_vec', 'endact_frame');
      const readyVec = ensureSvgTexture(
        this,
        'endact_4_vec',
        'assets/story/endact_4_vec.svg',
        () => this.drawCompositeFrame4(),
        1,
      );
      const readyFrm = ensureImageTexture(
        this,
        'endact_frame',
        'assets/story/endact_frame.png',
        () => this.drawCompositeFrame4(),
      );
      if (readyVec && readyFrm) this.drawCompositeFrame4();
      return;
    }

    const safeNum = Math.max(1, Math.min(5, this.frameNum));
    const key = `endact_${safeNum}`;
    const url = `assets/story/endact_${safeNum}.png`;
    this.loadedArtKeys.push(key);
    if (ensureImageTexture(this, key, url, () => this.drawSinglePanel(key))) {
      this.drawSinglePanel(key);
    }
  }

  private drawSinglePanel(key: string): void {
    if (!isSceneLive(this) || !this.textures.exists(key)) return;
    this.artContainer.removeAll(true);
    this.artContainer.add(this.add.image(400, 300, key).setDisplaySize(800, 600));
  }

  private drawCompositeFrame4(): void {
    if (!isSceneLive(this)) return;
    this.artContainer.removeAll(true);
    if (this.textures.exists('endact_4_vec')) {
      this.artContainer.add(this.add.image(400, 300, 'endact_4_vec').setDisplaySize(800, 600));
    }
    if (this.textures.exists('endact_frame')) {
      this.artContainer.add(this.add.image(400, 300, 'endact_frame').setDisplaySize(800, 600));
    }
  }

  private scheduleStormBursts(): void {
    const bursts: Array<{ delay: number; x: number; y: number }> = [
      { delay: 450, x: 335, y: 235 },
      { delay: 750, x: 360, y: 345 },
      { delay: 1050, x: 450, y: 260 },
    ];
    bursts.forEach((b, idx) => {
      this.time.delayedCall(b.delay, () => {
        if (!isSceneLive(this)) return;
        if (idx === 0) gameAudio.playSfx(this, 'SFX_THUNDERSTORMSTAFF', 0.4);
        this.spawnSparks(b.x, b.y);
      });
    });
  }

  private spawnSparks(cx: number, cy: number): void {
    for (let i = 0; i < 18; i += 1) {
      const angle = (Math.PI * 2 * i) / 18 + Math.random() * 0.25;
      const dist = 42 + Math.random() * 72;
      const dot = this.add.circle(cx, cy, 3 + Math.random() * 2.5, 0xffe484, 0.95).setDepth(30);
      this.tweens.add({
        targets: dot,
        x: cx + Math.cos(angle) * dist,
        y: cy + Math.sin(angle) * dist,
        alpha: 0,
        scale: 0.2,
        duration: 620,
        ease: 'Cubic.easeOut',
        onComplete: () => dot.destroy(),
      });
    }
  }
}
