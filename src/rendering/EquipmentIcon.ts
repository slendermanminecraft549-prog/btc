import Phaser from 'phaser';
import { t } from '../i18n';
import type { EquipmentDef, ItemRarity } from '../shared/types';
import { gameAudio } from './AudioManager';
import { ensureItemIconLoaded } from './DynamicSvgLoader';
import { rarityFrameKey, resolveItemFrameTier } from './RarityFrameCatalog';
import { UI_FONT } from './SwfAssetCatalog';
import { uiChromeKey } from './SwfUiChrome';
import { RIG_SVG_LOAD_SCALE } from './ViewportManager';

const RARITY_BORDER: Record<ItemRarity, number> = {
  common: 0x8f7754,
  uncommon: 0x4ca65b,
  rare: 0x478be0,
  epic: 0xc264f0,
  legendary: 0xf29f24,
};

function attachFittedIcon(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  texKey: string,
  size: number,
  insertIdx: number,
): Phaser.GameObjects.Image {
  const img = scene.add.image(0, -2, texKey);
  const maxDim = Math.max(img.width, img.height, 1);
  const logicalMax = maxDim / RIG_SVG_LOAD_SCALE;
  const targetPx = Math.min(size - 8, Math.max(logicalMax * (size / 54), size * 0.64));
  img.setScale(targetPx / maxDim);
  container.addAt(img, insertIdx);
  return img;
}

export function createItemTile(
  scene: Phaser.Scene,
  params: {
    x: number;
    y: number;
    size?: number;
    item?: EquipmentDef;
    qty?: number;
    selected?: boolean;
    locked?: boolean;
    emptyLabel?: string;
    variant?: 'default' | 'collection' | 'craft';
    onClick?: () => void;
  },
): Phaser.GameObjects.Container {
  const size = params.size ?? 54;
  const c = scene.add.container(params.x, params.y);
  const isSwfSlot = params.variant === 'collection' || params.variant === 'craft';

  let bgRect: Phaser.GameObjects.Rectangle | undefined;
  let slotImg: Phaser.GameObjects.Image | undefined;

  if (isSwfSlot) {
    const texKey = uiChromeKey(params.variant === 'craft' ? 'slot_craft' : 'slot_collection');
    slotImg = scene.add.image(0, 0, texKey).setDisplaySize(size + 6, size + 6);
    if (params.selected) slotImg.setTint(0xffe89e);
    else if (params.locked) slotImg.setTint(0x664444);
    c.add(slotImg);
  } else {
    const borderCol = params.locked
      ? 0x6b3532
      : params.selected
        ? 0xffe478
        : params.item
          ? (params.item.isMythic ? 0xffe84d : RARITY_BORDER[params.item.rarity])
          : 0x6b5a45;
    const bgFill = params.locked ? 0x3a2424 : params.selected ? 0xfff3c4 : 0xffffff;
    bgRect = scene.add.rectangle(0, 0, size, size, bgFill, 0.98);
    const frameKey = rarityFrameKey(resolveItemFrameTier(params.item));
    if (scene.textures.exists(frameKey)) {
      const frameImg = scene.add
        .image(0, 0, frameKey)
        .setDisplaySize(size + 4, size + 4)
        .setTint(borderCol);
      c.add([bgRect, frameImg]);
    } else {
      bgRect.setStrokeStyle(params.selected ? 3 : 2, borderCol, 1);
      c.add(bgRect);
    }
  }

  if (params.locked) {
    const lockTxt = scene.add
      .text(0, 0, t('common.locked'), {
        fontFamily: UI_FONT,
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#e08b84',
      })
      .setOrigin(0.5);
    c.add(lockTxt);
    return c;
  }

  if (params.item) {
    const item = params.item;
    const { key, ready } = ensureItemIconLoaded(scene, item, () => {
      if (!c.active || !c.scene || !scene.textures.exists(key)) return;
      attachFittedIcon(scene, c, key, size, 1);
    });
    if (ready) attachFittedIcon(scene, c, key, size, 1);

    if (params.qty !== undefined) {
      if (isSwfSlot) {
        const qtyTxt = scene.add
          .text(0, size * 0.48, `x${params.qty}`, {
            fontFamily: 'monospace',
            fontSize: '10.5px',
            fontStyle: 'bold',
            color: '#ffffff',
            stroke: '#000000',
            strokeThickness: 3,
          })
          .setOrigin(0.5);
        c.add(qtyTxt);
      } else {
        const badgeBg = scene.add.rectangle(size * 0.24, size * 0.3, 24, 14, 0x140f0d, 0.9);
        const badgeTxt = scene.add
          .text(size * 0.24, size * 0.3, `x${params.qty}`, {
            fontFamily: 'monospace',
            fontSize: '10px',
            fontStyle: 'bold',
            color: '#ffe48a',
          })
          .setOrigin(0.5);
        c.add([badgeBg, badgeTxt]);
      }
    }
  } else if (params.emptyLabel) {
    const lbl = scene.add
      .text(0, 0, params.emptyLabel, {
        fontFamily: UI_FONT,
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#3a2c1e',
        align: 'center',
      })
      .setOrigin(0.5);
    c.add(lbl);
  }

  if (params.onClick) {
    c.setSize(size, size);
    c.setInteractive({ useHandCursor: true });
    c.on('pointerover', () => {
      if (bgRect) bgRect.setFillStyle(0xfff7dc, 1);
      if (slotImg && !params.selected) slotImg.setTint(0xfff4d0);
    });
    c.on('pointerout', () => {
      if (bgRect) bgRect.setFillStyle(params.selected ? 0xfff3c4 : 0xffffff, 0.98);
      if (slotImg) {
        if (params.selected) slotImg.setTint(0xffe89e);
        else slotImg.clearTint();
      }
    });
    c.on('pointerup', () => {
      gameAudio.playSfx(scene, 'SFX_ONCLICK', 0.4);
      params.onClick?.();
    });
  }

  return c;
}
