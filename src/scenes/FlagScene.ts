import Phaser from 'phaser';
import { FLAG_COLOR_PALETTE, getFlagPartById, getFlagPartsByLayer } from '../data/flags.data';
import { t } from '../i18n';
import { gameAudio } from '../rendering/AudioManager';
import { formatFlagUnlockReason, renderFlagPickerGrid, renderLayerColorSwatches } from '../rendering/FlagPickerGrid';
import { createFlagBadge } from '../rendering/FlagRenderer';
import { createMedievalButton, drawPanel } from '../rendering/MedievalUi';
import { UI_FONT } from '../rendering/SwfAssetCatalog';
import { renderTopMenuBar } from '../rendering/TopMenuBar';
import { showTutorialIfNeeded } from '../rendering/TutorialModal';
import { UI_THEME } from '../rendering/UiTheme';
import { drawFullBleedBackground } from '../rendering/ViewportManager';
import type { FlagLayer, PlayerFlagConfig } from '../shared/types';
import type { CampaignManager } from '../simulation/economy/CampaignManager';
import { createDefaultFlag, isFlagPartUnlocked } from '../simulation/economy/FlagManager';
import { SaveManager } from '../simulation/economy/SaveManager';

export class FlagScene extends Phaser.Scene {
  private campaign!: CampaignManager;
  private draft: PlayerFlagConfig = createDefaultFlag();
  private activeLayer: FlagLayer = 'fond';
  private page = 0;
  private statusMsg = '';
  private contentContainer!: Phaser.GameObjects.Container;

  constructor() {
    super({ key: 'FlagScene' });
  }

  public create(): void {
    gameAudio.playMusic(this, 'MUSIC_INTERFACES', 0.32);
    this.campaign = this.registry.get('campaign') as CampaignManager;
    const save = this.campaign.getSave();
    this.draft = { ...(save.flag ?? createDefaultFlag()) };
    this.activeLayer = 'fond';
    this.page = 0;
    this.statusMsg = '';

    drawFullBleedBackground(this, 'bg_stone_ui', 0x18120f, 0.08);
    this.contentContainer = this.add.container(0, 0);
    this.refresh();
    showTutorialIfNeeded(this, this.campaign, 'TUTORIAL_BANNER');
  }

  private setLayerColor(hex: string | null): void {
    if (this.activeLayer === 'fond') this.draft.fondTint = hex;
    else if (this.activeLayer === 'symbole2') this.draft.symbole2Tint = hex;
    else this.draft.symbole1Tint = hex;
    this.statusMsg = '';
    this.refresh();
  }

  private randomizeDraft(): void {
    const save = this.campaign.getSave();
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const fonds = getFlagPartsByLayer('fond').filter((p) => isFlagPartUnlocked(save, p.id));
    const sym2s = getFlagPartsByLayer('symbole2').filter((p) => isFlagPartUnlocked(save, p.id));
    const sym1s = getFlagPartsByLayer('symbole1').filter((p) => isFlagPartUnlocked(save, p.id));

    this.draft = {
      fondId: pick(fonds).id,
      symbole2Id: sym2s.length > 0 ? pick(sym2s).id : null,
      symbole1Id: sym1s.length > 0 ? pick(sym1s).id : null,
      fondTint: pick([...FLAG_COLOR_PALETTE]).hex,
      symbole2Tint: pick([...FLAG_COLOR_PALETTE]).hex,
      symbole1Tint: pick([...FLAG_COLOR_PALETTE]).hex,
    };
    this.statusMsg = '';
    this.refresh();
  }

  private refresh(): void {
    this.contentContainer.destroy(true);
    this.contentContainer = this.add.container(0, 0);

    const save = this.campaign.getSave();
    renderTopMenuBar(this, save, 'flag', this.contentContainer);

    const leftPanel = drawPanel(this, 158, 326, 286, 512, {
      fill: UI_THEME.bgPanel,
      border: UI_THEME.borderSlate,
      radius: 10,
    });
    const title = this.add
      .text(158, 96, t('flag.title'), { fontFamily: UI_FONT, fontSize: '14px', fontStyle: 'bold', color: UI_THEME.goldText })
      .setOrigin(0.5);

    const previewBg = drawPanel(this, 158, 228, 204, 204, {
      fill: UI_THEME.bgCard,
      border: UI_THEME.borderGold,
      radius: 8,
    });
    const flagBadge = createFlagBadge(this, 158, 228, 182, this.draft);
    this.contentContainer.add([leftPanel, title, previewBg, flagBadge]);

    renderLayerColorSwatches(this, this.contentContainer, {
      activeLayer: this.activeLayer,
      draft: this.draft,
      onSelectColor: (hex) => this.setLayerColor(hex),
    });

    const randBtn = createMedievalButton(this, 158, 492, 220, 34, t('flag.randomBtn'), () => this.randomizeDraft(), {
      variant: 'secondary',
      fontSize: '12px',
    });
    const saveBtn = createMedievalButton(
      this,
      158,
      538,
      220,
      40,
      t('flag.saveBtn'),
      () => {
        const res = this.campaign.savePlayerFlag(this.draft);
        if (!res.ok) return;
        gameAudio.playSfx(this, 'SFX_EQUIPITEM', 0.5);
        SaveManager.save(this.campaign);
        this.statusMsg = t('flag.savedMsg');
        this.refresh();
      },
      { variant: 'success', fontSize: '13px' },
    );
    this.contentContainer.add([randBtn.container, saveBtn.container]);

    const selId =
      this.activeLayer === 'fond'
        ? this.draft.fondId
        : this.activeLayer === 'symbole2'
          ? this.draft.symbole2Id
          : this.draft.symbole1Id;
    const selPart = getFlagPartById(selId);
    const defaultTip = selPart
      ? t('flag.readyTip', { name: `#${selPart.key.replace(/^FOND_|^SYMBOLE[12]_/, '')}` })
      : t('flag.none');

    const tipLabel = renderFlagPickerGrid(this, this.contentContainer, {
      save,
      activeLayer: this.activeLayer,
      draft: this.draft,
      page: this.page,
      tipText: this.statusMsg || defaultTip,
      onSelectLayer: (layer) => {
        this.activeLayer = layer;
        this.page = 0;
        this.statusMsg = '';
        this.refresh();
      },
      onPage: (next) => {
        this.page = next;
        this.refresh();
      },
      onSelectPart: (part) => {
        if (this.activeLayer === 'fond' && part) this.draft.fondId = part.id;
        else if (this.activeLayer === 'symbole2') this.draft.symbole2Id = part ? part.id : null;
        else if (this.activeLayer === 'symbole1') this.draft.symbole1Id = part ? part.id : null;
        this.statusMsg = '';
        this.refresh();
      },
      onHoverLocked: (part) => {
        const lockMsg = t('flag.lockedTip', { req: formatFlagUnlockReason(part) });
        this.statusMsg = lockMsg;
        if (tipLabel.active) tipLabel.setText(lockMsg);
      },
    });
  }
}
