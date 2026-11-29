import Phaser from 'phaser';
import { BOOSTER_SETS, getPacksBySet, type BoosterPackDef } from '../data/boosters.data';
import { getBoosterSetText, t } from '../i18n';
import { gameAudio } from '../rendering/AudioManager';
import { renderBoosterPackCard, renderDailyWeeklyStrip } from '../rendering/BoosterCardView';
import { renderBoosterRewardModal, type BoosterModalState } from '../rendering/BoosterRewardModal';
import { createMedievalButton, drawPanel } from '../rendering/MedievalUi';
import { UI_FONT } from '../rendering/SwfAssetCatalog';
import { renderTopMenuBar } from '../rendering/TopMenuBar';
import { showTutorialIfNeeded } from '../rendering/TutorialModal';
import { fitTextToWidth, UI_THEME } from '../rendering/UiTheme';
import { drawFullBleedBackground } from '../rendering/ViewportManager';
import { getTodaySpecialPacks } from '../simulation/economy/BoosterOpener';
import type { CampaignManager } from '../simulation/economy/CampaignManager';
import { SaveManager } from '../simulation/economy/SaveManager';

export class BoosterShopScene extends Phaser.Scene {
  private campaign!: CampaignManager;
  private contentContainer!: Phaser.GameObjects.Container;
  private activeSetIdx = 0;
  private modalState: BoosterModalState | null = null;

  constructor() {
    super({ key: 'BoosterShopScene' });
  }

  public create(): void {
    gameAudio.playMusic(this, 'MUSIC_INTERFACES', 0.32);
    this.campaign = this.registry.get('campaign') as CampaignManager;
    this.activeSetIdx = 0;
    this.modalState = null;

    drawFullBleedBackground(this, 'bg_booster', 0x181217, 0.18, 0x160f18);

    this.contentContainer = this.add.container(0, 0);
    this.refresh();
    showTutorialIfNeeded(this, this.campaign, 'TUTORIAL_BOOSTER');
  }

  private handleBuyPack(pack: BoosterPackDef): void {
    const res = this.campaign.buyBoosterPack(pack.id);
    if (!res.ok || !res.items) return;

    gameAudio.playSfx(this, 'SFX_CASH', 0.55);
    SaveManager.save(this.campaign);
    this.modalState = {
      pack,
      items: res.items,
      page: 0,
      selectedIdx: 0,
    };
    this.refresh();
  }

  private refresh(): void {
    this.contentContainer.destroy(true);
    this.contentContainer = this.add.container(0, 0);

    const save = this.campaign.getSave();
    renderTopMenuBar(this, save, 'booster', this.contentContainer);

    const activeSet = BOOSTER_SETS[this.activeSetIdx] ?? BOOSTER_SETS[0];

    const headerBar = drawPanel(this, 224, 96, 388, 48, {
      fill: UI_THEME.bgPanel,
      border: UI_THEME.borderSlate,
      radius: 8,
    });
    const shelf = drawPanel(this, 400, 344, 776, 424, {
      fill: UI_THEME.bgPanel,
      border: UI_THEME.borderSlate,
      alpha: 0.92,
      radius: 10,
    });
    this.contentContainer.add([shelf, headerBar]);

    const prevSetBtn = createMedievalButton(
      this,
      50,
      96,
      28,
      28,
      '◀',
      () => {
        this.activeSetIdx = (this.activeSetIdx - 1 + BOOSTER_SETS.length) % BOOSTER_SETS.length;
        this.refresh();
      },
      { variant: 'secondary', fontSize: '11px' },
    );

    const nextSetBtn = createMedievalButton(
      this,
      398,
      96,
      28,
      28,
      '▶',
      () => {
        this.activeSetIdx = (this.activeSetIdx + 1) % BOOSTER_SETS.length;
        this.refresh();
      },
      { variant: 'secondary', fontSize: '11px' },
    );

    const setMetaTxt = getBoosterSetText(activeSet);
    const setTitle = this.add
      .text(224, 88, setMetaTxt.title, {
        fontFamily: UI_FONT,
        fontSize: '12px',
        fontStyle: 'bold',
        color: UI_THEME.goldText,
      })
      .setOrigin(0.5);
    fitTextToWidth(setTitle, 300);

    const setSub = this.add
      .text(224, 105, setMetaTxt.subtitle, {
        fontFamily: UI_FONT,
        fontSize: '9.5px',
        color: UI_THEME.textMuted,
      })
      .setOrigin(0.5);
    fitTextToWidth(setSub, 300);

    this.contentContainer.add([prevSetBtn.container, nextSetBtn.container, setTitle, setSub]);

    const shortKeys = ['shop.tabPrime', 'shop.tabExp', 'shop.tabMythic'];
    BOOSTER_SETS.forEach((_setMeta, idx) => {
      const btn = createMedievalButton(
        this,
        482 + idx * 106,
        96,
        100,
        32,
        t(shortKeys[idx]),
        () => {
          this.activeSetIdx = idx;
          this.refresh();
        },
        { variant: 'tab', fontSize: '11px' },
      );
      btn.setActive(idx === this.activeSetIdx);
      this.contentContainer.add(btn.container);
    });

    // 7 SWF packs of the active set (Row 1: 4 cards, Row 2: 3 cards)
    const setPacks = getPacksBySet(activeSet.id);
    const positions = [
      { x: 115, y: 224 },
      { x: 305, y: 224 },
      { x: 495, y: 224 },
      { x: 685, y: 224 },
      { x: 210, y: 404 },
      { x: 400, y: 404 },
      { x: 590, y: 404 },
    ];

    setPacks.forEach((pack, idx) => {
      const pos = positions[idx];
      if (!pos) return;
      const card = renderBoosterPackCard(this, {
        x: pos.x,
        y: pos.y,
        pack,
        setMeta: activeSet,
        playerGold: save.gold,
        onBuy: (chosen) => this.handleBuyPack(chosen),
      });
      this.contentContainer.add(card);
    });

    // Daily & Weekly featured creature packs (SWF InitDaily)
    const { dailyPack, weeklyPack } = getTodaySpecialPacks();
    const dailyStrip = renderDailyWeeklyStrip(this, {
      y: 548,
      dailyPack,
      weeklyPack,
      playerGold: save.gold,
      onBuy: (chosen) => this.handleBuyPack(chosen),
    });
    this.contentContainer.add(dailyStrip);

    // Opened pack modal (SWF BoosterPackInfoScreen)
    if (this.modalState) {
      const modal = renderBoosterRewardModal(this, {
        state: this.modalState,
        playerGold: save.gold,
        onSelect: (idx) => {
          if (!this.modalState) return;
          this.modalState.selectedIdx = idx;
          this.refresh();
        },
        onPage: (nextPage) => {
          if (!this.modalState) return;
          this.modalState.page = nextPage;
          this.modalState.selectedIdx = nextPage * 12;
          this.refresh();
        },
        onBuyAgain: (pack) => this.handleBuyPack(pack),
        onClose: () => {
          this.modalState = null;
          this.refresh();
        },
      });
      this.contentContainer.add(modal);
    }
  }
}
