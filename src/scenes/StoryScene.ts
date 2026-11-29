import Phaser from 'phaser';
import { getCampaignStage } from '../data/campaign.data';
import { getStageText, t } from '../i18n';
import { gameAudio } from '../rendering/AudioManager';
import { ensureSvgTexture, isSceneLive, releaseTexture } from '../rendering/DynamicSvgLoader';
import { createMedievalButton, drawParchmentPanel } from '../rendering/MedievalUi';
import { openPreBattleInfoModal } from '../rendering/PreBattleInfoModal';
import { UI_FONT } from '../rendering/SwfAssetCatalog';
import { drawFullBleedBackground } from '../rendering/ViewportManager';
import type { ActStageDef } from '../shared/types';
import type { CampaignManager } from '../simulation/economy/CampaignManager';
import { buildPlayerDeployPlan } from '../simulation/squads/ArmyDeployer';

interface StorySceneInit {
  stageId?: number;
}

export class StoryScene extends Phaser.Scene {
  private stage!: ActStageDef;
  private currentPage = 1;
  private storyPages: string[] = [];
  private artContainer!: Phaser.GameObjects.Container;
  private bodyText!: Phaser.GameObjects.Text;
  private pageText?: Phaser.GameObjects.Text;
  private prevBtn?: ReturnType<typeof createMedievalButton>;
  private nextBtn?: ReturnType<typeof createMedievalButton>;
  private loadedArtKey: string | null = null;

  constructor() {
    super({ key: 'StoryScene' });
  }

  public init(data?: StorySceneInit): void {
    this.stage = getCampaignStage(data?.stageId ?? 1);
    const stText = getStageText(this.stage);
    this.storyPages = stText.storyPages.length > 0 ? stText.storyPages : [stText.story];
    this.currentPage = 1;
    this.pageText = undefined;
    this.prevBtn = undefined;
    this.nextBtn = undefined;
    this.loadedArtKey = null;
  }

  public create(): void {
    this.events.once('shutdown', () => {
      const k = this.loadedArtKey;
      if (k) queueMicrotask(() => releaseTexture(this, k));
    });
    gameAudio.playMusic(this, 'MUSIC_INTERFACES', 0.3);
    gameAudio.playSfx(this, 'SFX_LETTER', 0.45);
    drawFullBleedBackground(this, 'bg_stone_ui', 0x16100d, 0.45, 0x140e0b);

    const stText = getStageText(this.stage);
    const campaign = this.registry.get('campaign') as CampaignManager;
    const deployedCount = buildPlayerDeployPlan(campaign.getSave()).entries.reduce(
      (sum, e) => sum + e.quantity,
      0,
    );

    drawParchmentPanel(this, 400, 34, 760, 42, 0x211813, 0xc9a155, 0.96);
    this.add
      .text(36, 34, t('story.chapterTag', { ch: this.stage.chapter, code: this.stage.code }), {
        fontFamily: UI_FONT,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#d4b886',
      })
      .setOrigin(0, 0.5);
    this.add
      .text(400, 34, stText.name, {
        fontFamily: UI_FONT,
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#ffe48f',
      })
      .setOrigin(0.5);

    drawParchmentPanel(this, 400, 204, 460, 272, 0x120d0b, 0xc9a155, 0.98);
    this.artContainer = this.add.container(0, 0);
    this.loadAndRenderArtwork();

    drawParchmentPanel(this, 400, 434, 756, 158, 0x1b1410, 0xc9a155, 0.97);
    this.bodyText = this.add
      .text(400, 434, '', {
        fontFamily: UI_FONT,
        fontSize: '13.5px',
        lineSpacing: 5,
        color: '#f2e5ce',
        align: 'center',
        wordWrap: { width: 700 },
      })
      .setOrigin(0.5);

    if (this.storyPages.length > 1) {
      this.prevBtn = createMedievalButton(
        this,
        312,
        548,
        52,
        36,
        '<',
        () => this.turnPage(-1),
        { fontSize: '16px' },
      );
      this.nextBtn = createMedievalButton(
        this,
        488,
        548,
        52,
        36,
        '>',
        () => this.turnPage(1),
        { fontSize: '16px' },
      );
      drawParchmentPanel(this, 400, 548, 112, 34, 0x211813, 0x8f7443, 0.95);
      this.pageText = this.add
        .text(400, 548, '', {
          fontFamily: UI_FONT,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#ffe082',
        })
        .setOrigin(0.5);
    }

    createMedievalButton(
      this,
      96,
      548,
      140,
      40,
      t('story.back'),
      () => this.scene.start('CampaignScene', { stageId: this.stage.id }),
      { fontSize: '12px' },
    );
    createMedievalButton(
      this,
      218,
      548,
      88,
      40,
      t('story.army'),
      () => this.scene.start('ArmyFormationScene'),
      { bg: 0x3b592c, hover: 0x4f783b, fontSize: '12px' },
    );
    createMedievalButton(
      this,
      684,
      548,
      180,
      44,
      deployedCount > 0 ? t('story.fight') : t('camp.noUnits'),
      () => this.launchBattle(),
      { bg: 0x8f2d1b, hover: 0xb83b24, fontSize: '14px', disabled: deployedCount <= 0 },
    );

    if (this.input.keyboard) {
      this.input.keyboard.on('keydown-LEFT', () => this.turnPage(-1));
      this.input.keyboard.on('keydown-RIGHT', () => this.turnPage(1));
      this.input.keyboard.on('keydown-ENTER', () => {
        if (deployedCount > 0) this.launchBattle();
      });
    }

    this.refreshPage();
  }

  private loadAndRenderArtwork(): void {
    const iconNum = String(this.stage.campaignIcon).padStart(2, '0');
    const texKey = `story_art_${iconNum}`;
    const url = `assets/story/story_${iconNum}.svg`;
    this.loadedArtKey = texKey;
    const ready = ensureSvgTexture(this, texKey, url, () => {
      if (isSceneLive(this)) this.drawLoadedArtwork(texKey);
    }, 1.25);

    if (ready) {
      this.drawLoadedArtwork(texKey);
      return;
    }

    const fallback = this.add
      .text(400, 204, t('story.loadingArt'), {
        fontFamily: UI_FONT,
        fontSize: '13px',
        color: '#cbb894',
      })
      .setOrigin(0.5);
    this.artContainer.add(fallback);
  }

  private drawLoadedArtwork(texKey: string): void {
    if (!isSceneLive(this) || !this.artContainer?.active || !this.textures.exists(texKey)) return;
    this.artContainer.removeAll(true);
    const img = this.add.image(400, 204, texKey);
    const maxW = 444;
    const maxH = 256;
    const scale = Math.min(maxW / Math.max(1, img.width), maxH / Math.max(1, img.height));
    img.setScale(scale);
    this.artContainer.add(img);
  }

  private turnPage(delta: -1 | 1): void {
    const next = this.currentPage + delta;
    if (next < 1 || next > this.storyPages.length) return;
    gameAudio.playSfx(this, 'SFX_LETTER', 0.45);
    this.currentPage = next;
    this.refreshPage();
  }

  private refreshPage(): void {
    const text = this.storyPages[this.currentPage - 1] ?? '';
    this.bodyText.setAlpha(0.25).setText(text);
    this.tweens.add({ targets: this.bodyText, alpha: 1, duration: 220 });

    if (this.pageText?.active) {
      this.pageText.setText(
        t('story.page', { cur: this.currentPage, max: this.storyPages.length }),
      );
    }
    if (this.prevBtn?.label.active) this.prevBtn.setEnabled(this.currentPage > 1);
    if (this.nextBtn?.label.active) this.nextBtn.setEnabled(this.currentPage < this.storyPages.length);
  }

  private launchBattle(): void {
    gameAudio.playSfx(this, 'SFX_ONCLICK', 0.5);
    const campaign = this.registry.get('campaign') as CampaignManager;
    openPreBattleInfoModal(this, {
      save: campaign.getSave(),
      title: getStageText(this.stage).name,
      stage: this.stage,
      onFight: () => this.scene.start('BattleFieldScene', { stageId: this.stage.id }),
    });
  }
}
