import Phaser from 'phaser';
import { t } from '../i18n';
import { getItemDescription, getItemName } from '../i18n/itemFormatter';
import type { CraftTier, EquipmentDef } from '../shared/types';
import { createItemTile } from './EquipmentIcon';
import { createMedievalButton, drawParchmentPanel } from './MedievalUi';
import { UI_FONT } from './SwfAssetCatalog';
import { computePhysicalViewport } from './ViewportManager';

export function openCraftConfirmModal(
  scene: Phaser.Scene,
  tier: CraftTier,
  craftPoints: number,
  onConfirm: () => void,
): void {
  const vp = computePhysicalViewport();
  const overlay = scene.add.container(0, 0).setDepth(820);
  const dim = scene.add
    .rectangle(400, 300, Math.max(900, vp.worldW + 40), Math.max(700, vp.worldH + 40), 0x090709, 0.72)
    .setInteractive();
  const box = drawParchmentPanel(scene, 400, 300, 400, 196, 0x211812, 0xe8b954, 0.99);
  const title = scene.add
    .text(400, 228, t('craft.confirmTitle'), { fontFamily: UI_FONT, fontSize: '15px', fontStyle: 'bold', color: '#ffe082' })
    .setOrigin(0.5);
  const body = scene.add
    .text(400, 278, t('craft.confirmBody', { tier: t(`rarity.${tier}`).toUpperCase(), pts: craftPoints.toLocaleString() }), {
      fontFamily: UI_FONT,
      fontSize: '12px',
      color: '#ede0cc',
      align: 'center',
      wordWrap: { width: 356 },
    })
    .setOrigin(0.5);

  const yesBtn = createMedievalButton(scene, 330, 352, 120, 34, t('common.confirm'), () => {
    overlay.destroy(true);
    onConfirm();
  }, { bg: 0x2e6b34, hover: 0x3f8f47, fontSize: '12px' });
  const noBtn = createMedievalButton(scene, 470, 352, 120, 34, t('common.cancel'), () => overlay.destroy(true), {
    bg: 0x5c2622,
    hover: 0x7d3530,
    fontSize: '12px',
  });
  overlay.add([dim, box, title, body, yesBtn.container, noBtn.container]);
}

export function openCraftResultModal(
  scene: Phaser.Scene,
  tier: CraftTier,
  item: EquipmentDef,
): void {
  const vp = computePhysicalViewport();
  const overlay = scene.add.container(0, 0).setDepth(830);
  const dim = scene.add
    .rectangle(400, 300, Math.max(900, vp.worldW + 40), Math.max(700, vp.worldH + 40), 0x090709, 0.78)
    .setInteractive();
  const box = drawParchmentPanel(scene, 400, 300, 440, 290, 0x1e161d, 0xf2bf57, 0.99);
  const title = scene.add
    .text(400, 182, t('craft.resultTitle'), { fontFamily: UI_FONT, fontSize: '18px', fontStyle: 'bold', color: '#ffe082' })
    .setOrigin(0.5);
  const sub = scene.add
    .text(400, 208, t('craft.resultSub', { tier: t(`rarity.${tier}`).toUpperCase() }), {
      fontFamily: UI_FONT,
      fontSize: '11.5px',
      color: '#9cf0a8',
    })
    .setOrigin(0.5);
  const tile = createItemTile(scene, { x: 400, y: 266, size: 74, item, qty: 1, selected: true });
  const name = scene.add
    .text(400, 322, `#${(item.swfId ?? 0) + 1} ${getItemName(item)}`, {
      fontFamily: UI_FONT,
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#ffe48a',
    })
    .setOrigin(0.5);
  const desc = scene.add
    .text(400, 356, getItemDescription(item), {
      fontFamily: UI_FONT,
      fontSize: '10.5px',
      color: '#e6d8c5',
      align: 'center',
      wordWrap: { width: 390 },
    })
    .setOrigin(0.5);
  const okBtn = createMedievalButton(scene, 400, 412, 136, 36, t('shop.confirmBtn'), () => overlay.destroy(true), {
    bg: 0x2d5e37,
    hover: 0x3b7a48,
    fontSize: '13px',
  });
  overlay.add([dim, box, title, sub, tile, name, desc, okBtn.container]);
}
