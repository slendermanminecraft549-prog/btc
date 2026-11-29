import Phaser from 'phaser';
import { ALL_EQUIPMENT, getEquipment } from '../data/itemsExtra.data';
import { t } from '../i18n';
import { getItemDescription, getItemName } from '../i18n/itemFormatter';
import type { CampaignSaveV2, EquipSlot, EquipmentDef, UnitLoadout } from '../shared/types';
import { returnLoadoutToInventory } from '../simulation/economy/InventoryManager';
import { filterEquipment, type RarityFilter } from '../simulation/economy/ItemFilterHelper';
import { createItemTile } from './EquipmentIcon';
import { createMedievalButton, drawPanel, drawParchmentPanel } from './MedievalUi';
import { renderRarityFilterBar } from './RarityFilterBar';
import { UI_FONT } from './SwfAssetCatalog';
import { UI_THEME } from './UiTheme';

export type ItemFilterTab = 'all' | 'weapon' | 'shield' | 'armor' | 'special';

export interface PickerCallbacks {
  onSelectFilter: (filter: ItemFilterTab) => void;
  onEquipItem: (slot: EquipSlot, itemId: string | null) => void;
}

const FILTERS: ReadonlyArray<{ id: ItemFilterTab; key: string }> = [
  { id: 'all', key: 'filter.all' },
  { id: 'weapon', key: 'filter.weapon' },
  { id: 'shield', key: 'filter.shield' },
  { id: 'armor', key: 'filter.armor' },
  { id: 'special', key: 'filter.special' },
];

const CREATURES_PER_PAGE = 5;
const ITEMS_PER_PAGE = 18;

export class UnitCreatorPicker {
  private readonly scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;
  private inspectedItem: EquipmentDef | null = null;
  private creaturePage = 0;
  private itemPage = 0;
  private activeRarity: RarityFilter = 'all';
  private searchQuery = '';

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.container = scene.add.container(0, 0);
  }

  public render(params: {
    save: CampaignSaveV2;
    loadout: UnitLoadout;
    activeFilter: ItemFilterTab;
    editingOldLoadout?: UnitLoadout;
    editingOldQty?: number;
    callbacks: PickerCallbacks;
  }): void {
    this.container.destroy(true);
    this.container = this.scene.add.container(0, 0);

    const { save, loadout, activeFilter, callbacks } = params;
    const availPool: Record<string, number> = { ...save.inventory };
    if (params.editingOldLoadout && params.editingOldQty) {
      returnLoadoutToInventory(availPool, params.editingOldLoadout, params.editingOldQty);
    }

    const crtPanel = drawPanel(this.scene, 592, 122, 392, 124, {
      fill: UI_THEME.bgPanel,
      border: UI_THEME.borderSlate,
      radius: 10,
    });
    const creatures = ALL_EQUIPMENT.filter((it) => it.slot === 'creature' && (availPool[it.id] ?? 0) > 0);
    const crtTotalPages = Math.max(1, Math.ceil(creatures.length / CREATURES_PER_PAGE));
    this.creaturePage = Math.max(0, Math.min(this.creaturePage, crtTotalPages - 1));

    const crtTitle = this.scene.add.text(
      410,
      70,
      t('creator.creaturesHeader', { page: this.creaturePage + 1, total: crtTotalPages }),
      { fontFamily: UI_FONT, fontSize: '12px', fontStyle: 'bold', color: UI_THEME.goldText, stroke: '#0a0c0f', strokeThickness: 2 },
    );
    this.container.add([crtPanel, crtTitle]);

    if (crtTotalPages > 1) {
      const cPrev = createMedievalButton(this.scene, 722, 76, 26, 22, '◀', () => {
        this.creaturePage = Math.max(0, this.creaturePage - 1);
        this.render(params);
      }, { variant: 'secondary', fontSize: '10px', disabled: this.creaturePage <= 0 });
      const cNext = createMedievalButton(this.scene, 754, 76, 26, 22, '▶', () => {
        this.creaturePage = Math.min(crtTotalPages - 1, this.creaturePage + 1);
        this.render(params);
      }, { variant: 'secondary', fontSize: '10px', disabled: this.creaturePage >= crtTotalPages - 1 });
      this.container.add([cPrev.container, cNext.container]);
    }

    creatures
      .slice(this.creaturePage * CREATURES_PER_PAGE, (this.creaturePage + 1) * CREATURES_PER_PAGE)
      .forEach((crt, idx) => {
        const tile = createItemTile(this.scene, {
          x: 438 + idx * 72,
          y: 128,
          size: 54,
          item: crt,
          qty: availPool[crt.id] ?? 0,
          selected: loadout.creatureId === crt.id,
          onClick: () => {
            this.inspectedItem = crt;
            callbacks.onEquipItem('creature', crt.id);
          },
        });
        this.container.add(tile);
      });

    const invPanel = drawParchmentPanel(this.scene, 592, 346, 396, 316, 0x1a1411, 0x8a6e43, 0.96);
    this.container.add(invPanel);

    const creatureDef = getEquipment(loadout.creatureId);
    const weaponDef = getEquipment(loadout.weaponId);
    const ownedPool = ALL_EQUIPMENT.filter((it) => it.slot !== 'creature' && (availPool[it.id] ?? 0) > 0);
    const ownedItems = filterEquipment(ownedPool, {
      slot: activeFilter,
      rarity: this.activeRarity,
      searchQuery: this.searchQuery,
      getLocalizedName: getItemName,
    });
    const itemTotalPages = Math.max(1, Math.ceil(ownedItems.length / ITEMS_PER_PAGE));
    this.itemPage = Math.max(0, Math.min(this.itemPage, itemTotalPages - 1));

    const invTitle = this.scene.add.text(
      408,
      204,
      t('creator.invHeader', { count: ownedItems.length, page: this.itemPage + 1, total: itemTotalPages }),
      { fontFamily: UI_FONT, fontSize: '12px', fontStyle: 'bold', color: '#f5d27a' },
    );
    this.container.add(invTitle);

    if (itemTotalPages > 1) {
      const iPrev = createMedievalButton(this.scene, 722, 210, 26, 22, '◀', () => {
        this.itemPage = Math.max(0, this.itemPage - 1);
        this.render(params);
      }, { variant: 'secondary', fontSize: '10px', disabled: this.itemPage <= 0 });
      const iNext = createMedievalButton(this.scene, 754, 210, 26, 22, '▶', () => {
        this.itemPage = Math.min(itemTotalPages - 1, this.itemPage + 1);
        this.render(params);
      }, { variant: 'secondary', fontSize: '10px', disabled: this.itemPage >= itemTotalPages - 1 });
      this.container.add([iPrev.container, iNext.container]);
    }

    FILTERS.forEach((f, idx) => {
      const btn = createMedievalButton(
        this.scene,
        434 + idx * 68,
        240,
        64,
        24,
        t(f.key),
        () => {
          this.itemPage = 0;
          callbacks.onSelectFilter(f.id);
        },
        { variant: 'tab', fontSize: '10px' },
      );
      btn.setActive(f.id === activeFilter);
      this.container.add(btn.container);
    });

    renderRarityFilterBar(this.scene, this.container, {
      x: 576,
      y: 268,
      width: 344,
      activeRarity: this.activeRarity,
      searchQuery: this.searchQuery,
      onSelectRarity: (rarity) => {
        this.activeRarity = rarity;
        this.itemPage = 0;
        this.render(params);
      },
      onChangeSearch: (q) => {
        this.searchQuery = q;
        this.itemPage = 0;
        this.render(params);
      },
    });

    if (ownedItems.length === 0) {
      const empty = this.scene.add
        .text(580, 360, t('creator.emptyInv'), {
          fontFamily: UI_FONT,
          fontSize: '13px',
          color: '#c7b8a3',
          align: 'center',
          lineSpacing: 6,
        })
        .setOrigin(0.5);
      this.container.add(empty);
    } else {
      const lockAllByCrt = Boolean(creatureDef?.locksAllOthers);
      const lockAllByWpn = Boolean(weaponDef?.locksAllOthers);
      ownedItems.slice(this.itemPage * ITEMS_PER_PAGE, (this.itemPage + 1) * ITEMS_PER_PAGE).forEach((item, idx) => {
        const col = idx % 6;
        const row = Math.floor(idx / 6);
        const equipped = isItemEquipped(loadout, item);
        const slotBlocked =
          lockAllByCrt ||
          (item.slot === 'shield' && Boolean(weaponDef?.locksShield)) ||
          (item.slot !== 'weapon' && lockAllByWpn);

        const tile = createItemTile(this.scene, {
          x: 430 + col * 57,
          y: 316 + row * 56,
          size: 48,
          item,
          qty: availPool[item.id] ?? 0,
          selected: equipped,
          locked: slotBlocked,
          onClick: () => {
            this.inspectedItem = item;
            callbacks.onEquipItem(item.slot, equipped ? null : item.id);
          },
        });
        this.container.add(tile);
      });
    }

    const infoItem = this.inspectedItem ?? weaponDef ?? creatureDef;
    const descBg = drawParchmentPanel(this.scene, 592, 546, 392, 74, 0x17110d, 0x8a6e43, 0.96);
    const infoTitle = this.scene.add.text(
      408,
      518,
      infoItem
        ? t('creator.itemTitle', { name: getItemName(infoItem), qty: availPool[infoItem.id] ?? 0 })
        : t('creator.selectHint'),
      { fontFamily: UI_FONT, fontSize: '12px', fontStyle: 'bold', color: '#ffe082' },
    );
    const infoDesc = this.scene.add.text(408, 538, infoItem ? getItemDescription(infoItem) : '', {
      fontFamily: UI_FONT,
      fontSize: '10.5px',
      color: '#dfd2be',
      wordWrap: { width: 368 },
    });
    this.container.add([descBg, infoTitle, infoDesc]);
  }
}

function isItemEquipped(loadout: UnitLoadout, item: EquipmentDef): boolean {
  if (item.slot === 'weapon') return loadout.weaponId === item.id;
  if (item.slot === 'shield') return loadout.shieldId === item.id;
  if (item.slot === 'armor') return loadout.armorId === item.id;
  if (item.slot === 'special') return loadout.specialId === item.id;
  return loadout.creatureId === item.id;
}
