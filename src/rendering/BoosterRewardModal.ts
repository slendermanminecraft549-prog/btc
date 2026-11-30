import Phaser from 'phaser';
import { BOOSTER_SETS, type BoosterPackDef } from '../data/boosters.data';
import { getEquipment } from '../data/itemsExtra.data';
import { getBoosterPackName, getBoosterSetText, t } from '../i18n';
import { getItemDescription, getItemName } from '../i18n/itemFormatter';
import type { StageRewardItem } from '../shared/types';
import { createItemTile } from './EquipmentIcon';
import { createMedievalButton, drawParchmentPanel } from './MedievalUi';
import { UI_FONT } from './SwfAssetCatalog';
import { computePhysicalViewport } from './ViewportManager';

const ITEMS_PER_PAGE = 12;

export interface BoosterModalState {
  pack: BoosterPackDef;
  items: StageRewardItem[];
  page: number;
  selectedIdx: number;
}

export function renderBoosterRewardModal(
  scene: Phaser.Scene,
  opts: {
    state: BoosterModalState;
    playerGold: number;
    onSelect: (idx: number) => void;
    onPage: (nextPage: number) => void;
    onBuyAgain?: (pack: BoosterPackDef) => void;
    onClose: () => void;
  },
): Phaser.GameObjects.Container {
  const { state, playerGold, onSelect, onPage, onBuyAgain, onClose } = opts;
  const vp = computePhysicalViewport();
  const modal = scene.add.container(0, 0).setDepth(800);

  const backdrop = scene.add
    .rectangle(400, 300, Math.max(900, vp.worldW + 40), Math.max(700, vp.worldH + 40), 0x090709, 0.78)
    .setInteractive();
  modal.add(backdrop);

  const panel = drawParchmentPanel(scene, 400, 306, 710, 476, 0x1e161d, 0xf2bf57, 0.99);
  panel.setStrokeStyle(3, 0xf2bf57, 1);
  modal.add(panel);

  const setMeta = BOOSTER_SETS.find((s) => s.id === state.pack.setType);
  const setLabel = state.pack.format === 'special' ? t('shop.modalSpecial') : (setMeta ? getBoosterSetText(setMeta).title : '');
  const totalQty = state.items.reduce((acc, it) => acc + it.qty, 0);

  const fixedItem = state.pack.fixedItems?.[0] ? getEquipment(state.pack.fixedItems[0].itemId) : undefined;
  const packTitle = getBoosterPackName(state.pack, undefined, fixedItem ? getItemName(fixedItem) : undefined);

  const setTxt = scene.add
    .text(400, 92, setLabel, {
      fontFamily: UI_FONT,
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#d9c298',
    })
    .setOrigin(0.5);

  const titleTxt = scene.add
    .text(400, 114, t('shop.modalTitle', { name: packTitle.toUpperCase() }), {
      fontFamily: UI_FONT,
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#ffe07d',
    })
    .setOrigin(0.5);

  const subTxt = scene.add
    .text(400, 138, t('shop.modalSub', { qty: totalQty, types: state.items.length }), {
      fontFamily: UI_FONT,
      fontSize: '12px',
      color: '#9cf0a8',
    })
    .setOrigin(0.5);

  modal.add([setTxt, titleTxt, subTxt]);

  const closeX = createMedievalButton(scene, 728, 94, 34, 30, '✕', onClose, {
    bg: 0x5c2621,
    hover: 0x82362f,
    fontSize: '13px',
  });
  modal.add(closeX.container);

  const totalPages = Math.max(1, Math.ceil(state.items.length / ITEMS_PER_PAGE));
  const safePage = Math.max(0, Math.min(state.page, totalPages - 1));
  const startIdx = safePage * ITEMS_PER_PAGE;
  const pageItems = state.items.slice(startIdx, startIdx + ITEMS_PER_PAGE);

  const gridBg = drawParchmentPanel(scene, 400, 266, 656, 214, 0x161015, 0x8a6d3b, 0.94);
  modal.add(gridBg);

  pageItems.forEach((entry, localIdx) => {
    const absIdx = startIdx + localIdx;
    const col = localIdx % 6;
    const row = Math.floor(localIdx / 6);
    const tx = 135 + col * 106;
    const ty = 204 + row * 102;
    const def = getEquipment(entry.itemId);

    const tile = createItemTile(scene, {
      x: tx,
      y: ty,
      size: 62,
      item: def,
      qty: entry.qty,
      selected: absIdx === state.selectedIdx,
      onClick: () => onSelect(absIdx),
    });

    const lbl = scene.add
      .text(tx, ty + 42, def ? getItemName(def) : entry.itemId, {
        fontFamily: UI_FONT,
        fontSize: '10px',
        fontStyle: absIdx === state.selectedIdx ? 'bold' : 'normal',
        color: absIdx === state.selectedIdx ? '#ffe48a' : '#e6d8c5',
        align: 'center',
        wordWrap: { width: 96 },
      })
      .setOrigin(0.5);

    modal.add([tile, lbl]);
  });

  if (totalPages > 1) {
    const prevBtn = createMedievalButton(scene, 290, 388, 72, 24, t('shop.prevBtn'), () => onPage(safePage - 1), {
      fontSize: '10px',
      disabled: safePage <= 0,
    });
    const pageTxt = scene.add
      .text(400, 388, t('coll.page', { page: safePage + 1, total: totalPages }), {
        fontFamily: UI_FONT,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffe082',
      })
      .setOrigin(0.5);
    const nextBtn = createMedievalButton(scene, 510, 388, 72, 24, t('shop.nextBtn'), () => onPage(safePage + 1), {
      fontSize: '10px',
      disabled: safePage >= totalPages - 1,
    });
    modal.add([prevBtn.container, pageTxt, nextBtn.container]);
  }

  const infoBox = drawParchmentPanel(scene, 400, 444, 656, 68, 0x261d24, 0xa88346, 0.95);
  modal.add(infoBox);

  const selectedEntry = state.items[state.selectedIdx] ?? state.items[0];
  const selDef = selectedEntry ? getEquipment(selectedEntry.itemId) : undefined;
  if (selDef) {
    const rar = t(`rarity.${selDef.rarity}`);
    const slot = t(`slot.${selDef.slot}`);
    const hdr = `#${(selDef.swfId ?? 0) + 1} ${getItemName(selDef)} (×${selectedEntry.qty})  •  ${rar}  •  ${slot}`;
    const infoHdr = scene.add.text(90, 422, hdr, {
      fontFamily: UI_FONT,
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#ffe082',
    });
    const infoDesc = scene.add.text(90, 442, getItemDescription(selDef), {
      fontFamily: UI_FONT,
      fontSize: '10px',
      color: '#ded0bc',
      wordWrap: { width: 620 },
    });
    modal.add([infoHdr, infoDesc]);
  }

  if (onBuyAgain) {
    const canBuyAgain = playerGold >= state.pack.cost;
    const againBtn = createMedievalButton(
      scene,
      305,
      508,
      190,
      38,
      t('shop.buyAgain', { cost: state.pack.cost.toLocaleString() }),
      () => onBuyAgain(state.pack),
      {
        bg: 0x784a1c,
        hover: 0x9e6226,
        fontSize: '12px',
        disabled: !canBuyAgain,
      },
    );
    const okBtn = createMedievalButton(scene, 515, 508, 140, 38, t('shop.confirmBtn'), onClose, {
      bg: 0x2d5e37,
      hover: 0x3b7a48,
      fontSize: '13px',
    });
    modal.add([againBtn.container, okBtn.container]);
  } else {
    const okBtn = createMedievalButton(scene, 400, 508, 160, 38, t('shop.confirmBtn'), onClose, {
      bg: 0x2d5e37,
      hover: 0x3b7a48,
      fontSize: '13px',
    });
    modal.add(okBtn.container);
  }

  return modal;
}
