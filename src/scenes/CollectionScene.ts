import Phaser from 'phaser';
import { ALL_EQUIPMENT } from '../data/itemsExtra.data';
import { t } from '../i18n';
import { getItemName } from '../i18n/itemFormatter';
import { gameAudio } from '../rendering/AudioManager';
import {
  COLL_RARITIES as RARITIES,
  COLL_SET_TABS as SET_TABS,
  COLL_TABS as TABS,
  renderCollectionBottomBar,
  type CollectionFilter,
  type SetFilter,
} from '../rendering/CollectionBottomBar';
import { openCraftConfirmModal, openCraftResultModal } from '../rendering/CraftModals';
import { renderCraftPanel } from '../rendering/CraftPanelView';
import { createItemTile } from '../rendering/EquipmentIcon';
import { createMedievalButton, drawPanel } from '../rendering/MedievalUi';
import { UI_FONT } from '../rendering/SwfAssetCatalog';
import { renderTopMenuBar } from '../rendering/TopMenuBar';
import { fitTextToWidth, UI_THEME } from '../rendering/UiTheme';
import { drawFullBleedBackground } from '../rendering/ViewportManager';
import type { EquipmentDef } from '../shared/types';
import type { CampaignManager } from '../simulation/economy/CampaignManager';
import { getCraftTierForPoints } from '../simulation/economy/CraftManager';
import { filterEquipment, type RarityFilter } from '../simulation/economy/ItemFilterHelper';
import { SaveManager } from '../simulation/economy/SaveManager';

const ITEMS_PER_PAGE = 30;

export class CollectionScene extends Phaser.Scene {
  private campaign!: CampaignManager;
  private activeFilter: CollectionFilter = 'all';
  private activeSet: SetFilter = 'all';
  private activeRarity: RarityFilter = 'all';
  private searchQuery = '';
  private page = 0;
  private selectedItem: EquipmentDef = ALL_EQUIPMENT[0];
  private consumeQty = 1;
  private contentContainer!: Phaser.GameObjects.Container;
  private statusMsg = '';

  constructor() {
    super({ key: 'CollectionScene' });
  }

  public create(): void {
    gameAudio.playMusic(this, 'MUSIC_INTERFACES', 0.32);
    this.campaign = this.registry.get('campaign') as CampaignManager;
    this.statusMsg = '';
    this.consumeQty = 1;
    drawFullBleedBackground(this, 'bg_stone_ui', 0x0e1014, 0.22);
    this.contentContainer = this.add.container(0, 0);
    this.refresh();
  }

  private refresh(): void {
    this.contentContainer.destroy(true);
    this.contentContainer = this.add.container(0, 0);

    const save = this.campaign.getSave();
    renderTopMenuBar(this, save, 'collection', this.contentContainer);

    TABS.forEach((tab, idx) => {
      const isAct = this.activeFilter === tab.id;
      const btn = createMedievalButton(
        this,
        64,
        118 + idx * 56,
        104,
        46,
        t(tab.key),
        () => { this.activeFilter = tab.id; this.page = 0; this.refresh(); },
        { variant: 'tab', fontSize: '10px' },
      );
      btn.setActive(isAct);
      this.contentContainer.add(btn.container);
    });

    const outerFrame = drawPanel(this, 314, 312, 376, 480, {
      fill: UI_THEME.bgPanel,
      border: UI_THEME.borderSlate,
      radius: 10,
    });
    const innerGrid = drawPanel(this, 314, 344, 348, 304, {
      fill: 0x101318,
      border: 0x2d3442,
      radius: 7,
    });
    const collTitle = this.add.text(142, 92, t('nav.collection'), {
      fontFamily: UI_FONT,
      fontSize: '14px',
      fontStyle: 'bold',
      color: UI_THEME.goldText,
      stroke: '#0a0c0f',
      strokeThickness: 2.5,
    }).setOrigin(0, 0.5);
    this.contentContainer.add([outerFrame, innerGrid, collTitle]);

    const setIdx = SET_TABS.findIndex((s) => s.id === this.activeSet);
    const prevSet = createMedievalButton(this, 296, 92, 26, 24, '◀', () => {
      this.activeSet = SET_TABS[(setIdx - 1 + SET_TABS.length) % SET_TABS.length].id;
      this.page = 0;
      this.refresh();
    }, { variant: 'secondary', fontSize: '10px' });
    const setTxt = this.add.text(382, 92, t(SET_TABS[setIdx].key), {
      fontFamily: UI_FONT,
      fontSize: '11px',
      fontStyle: 'bold',
      color: UI_THEME.textPrimary,
    }).setOrigin(0.5);
    fitTextToWidth(setTxt, 130);
    const nextSet = createMedievalButton(this, 468, 92, 26, 24, '▶', () => {
      this.activeSet = SET_TABS[(setIdx + 1) % SET_TABS.length].id;
      this.page = 0;
      this.refresh();
    }, { variant: 'secondary', fontSize: '10px' });
    this.contentContainer.add([prevSet.container, setTxt, nextSet.container]);

    RARITIES.forEach((rar, idx) => {
      const btn = createMedievalButton(
        this,
        172 + idx * 71,
        130,
        66,
        24,
        t(`rarity.${rar}`),
        () => { this.activeRarity = rar; this.page = 0; this.refresh(); },
        { variant: 'tab', fontSize: '9px' },
      );
      btn.setActive(this.activeRarity === rar);
      this.contentContainer.add(btn.container);
    });

    const hasSearch = this.searchQuery.trim().length > 0;
    const searchBtn = createMedievalButton(this, 200, 162, 122, 24, hasSearch ? this.searchQuery.slice(0, 12) : t('filter.searchBtn'), () => {
      const val = window.prompt(t('filter.searchPrompt'), this.searchQuery);
      if (val !== null) { this.searchQuery = val.trim(); this.page = 0; this.refresh(); }
    }, { variant: 'secondary', fontSize: '9.5px' });
    searchBtn.setActive(hasSearch);
    this.contentContainer.add(searchBtn.container);

    const list = filterEquipment(ALL_EQUIPMENT, {
      slot: this.activeFilter,
      setType: this.activeSet,
      rarity: this.activeRarity,
      searchQuery: this.searchQuery,
      getLocalizedName: getItemName,
    });
    const ownedDistinct = list.filter((it) => (save.inventory[it.id] ?? 0) > 0).length;
    const totalPages = Math.max(1, Math.ceil(list.length / ITEMS_PER_PAGE));
    this.page = Math.max(0, Math.min(this.page, totalPages - 1));

    const countTxt = this.add.text(486, 162, t('coll.unlocked', { owned: ownedDistinct, total: list.length }), {
      fontFamily: UI_FONT,
      fontSize: '10.5px',
      fontStyle: 'bold',
      color: '#9cf0a8',
    }).setOrigin(1, 0.5);
    this.contentContainer.add(countTxt);

    const pageItems = list.slice(this.page * ITEMS_PER_PAGE, (this.page + 1) * ITEMS_PER_PAGE);
    pageItems.forEach((item, idx) => {
      const col = idx % 5;
      const row = Math.floor(idx / 5);
      const tx = 186 + col * 64;
      const ty = 222 + row * 48;
      const qty = save.inventory[item.id] ?? 0;

      const tile = createItemTile(this, {
        x: tx, y: ty, size: 42, item, qty,
        selected: this.selectedItem.id === item.id,
        onClick: () => {
          this.selectedItem = item;
          this.consumeQty = qty > 0 ? 1 : 0;
          this.statusMsg = '';
          this.refresh();
        },
      });
      if (qty === 0) tile.setAlpha(0.45);
      this.contentContainer.add(tile);
    });

    const prevPageBtn = createMedievalButton(this, 240, 522, 54, 26, '◀', () => {
      this.page = Math.max(0, this.page - 1);
      this.refresh();
    }, { variant: 'secondary', fontSize: '11px', disabled: this.page <= 0 });
    const pageTxt = this.add.text(314, 522, `${this.page + 1} / ${totalPages}`, {
      fontFamily: 'monospace',
      fontSize: '11px',
      fontStyle: 'bold',
      color: UI_THEME.goldText,
    }).setOrigin(0.5);
    const nextPageBtn = createMedievalButton(this, 388, 522, 54, 26, '▶', () => {
      this.page = Math.min(totalPages - 1, this.page + 1);
      this.refresh();
    }, { variant: 'secondary', fontSize: '11px', disabled: this.page >= totalPages - 1 });
    this.contentContainer.add([prevPageBtn.container, pageTxt, nextPageBtn.container]);

    const sel = this.selectedItem;
    const ownedQty = save.inventory[sel.id] ?? 0;
    this.consumeQty = ownedQty > 0 ? Math.max(1, Math.min(ownedQty, this.consumeQty || 1)) : 0;
    const craftPts = save.craftPoints ?? 0;
    const selName = getItemName(sel);

    renderCraftPanel(this, this.contentContainer, {
      selectedItem: sel, ownedQty, consumeQty: this.consumeQty, craftPoints: craftPts,
      onChangeQty: (next) => { this.consumeQty = ownedQty > 0 ? Math.max(1, Math.min(ownedQty, next)) : 0; this.refresh(); },
      onConsume: () => {
        const res = this.campaign.consumeForCraft(sel.id, this.consumeQty);
        if (!res.ok) return;
        gameAudio.playSfx(this, 'SFX_EQUIPITEM', 0.45);
        SaveManager.save(this.campaign);
        this.statusMsg = t('craft.consumedMsg', { qty: this.consumeQty, name: selName, pts: res.pointsGained ?? 0 });
        this.consumeQty = (this.campaign.getSave().inventory[sel.id] ?? 0) > 0 ? 1 : 0;
        this.refresh();
      },
      onCraft: () => {
        const tier = getCraftTierForPoints(craftPts);
        if (!tier) return;
        openCraftConfirmModal(this, tier, craftPts, () => {
          const res = this.campaign.craftFromMeter();
          if (!res.ok || !res.item || !res.tier) return;
          gameAudio.playSfx(this, 'SFX_CASH', 0.55);
          SaveManager.save(this.campaign);
          this.selectedItem = res.item;
          this.consumeQty = 1;
          this.statusMsg = t('craft.craftedMsg', { name: getItemName(res.item) });
          this.refresh();
          openCraftResultModal(this, res.tier, res.item);
        });
      },
    });

    renderCollectionBottomBar(this, this.contentContainer, {
      selectedItem: sel,
      ownedQty,
      statusMsg: this.statusMsg,
      onSell: () => {
        const res = this.campaign.sellInventoryItem(sel.id, 1);
        if (res.ok) {
          gameAudio.playSfx(this, 'SFX_CASH', 0.5);
          SaveManager.save(this.campaign);
          this.statusMsg = t('coll.soldMsg', { name: selName, gold: res.goldGained ?? 0 });
          this.refresh();
        }
      },
    });
  }
}
