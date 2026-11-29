import Phaser from 'phaser';
import { t } from '../i18n';
import type { CraftTier, EquipmentDef } from '../shared/types';
import {
  CRAFT_MAX_POINTS,
  CRAFT_THRESHOLDS,
  getCraftTierForPoints,
  getItemCraftValue,
} from '../simulation/economy/CraftManager';
import { createItemTile } from './EquipmentIcon';
import { createMedievalButton, drawPanel } from './MedievalUi';
import { UI_FONT } from './SwfAssetCatalog';
import { fitTextToWidth, UI_THEME } from './UiTheme';

const TIER_COLORS: Record<CraftTier, number> = {
  common: 0xd8dee4,
  uncommon: 0x3bd42a,
  rare: 0x2ea6e6,
  legendary: 0xf29f24,
};

function tierLabel(tier: CraftTier | null): string {
  if (!tier) return t('craft.tierNone');
  if (tier === 'legendary') return t('craft.tierLegendary');
  if (tier === 'rare') return t('craft.tierRare');
  if (tier === 'uncommon') return t('craft.tierUncommon');
  return t('craft.tierCommon');
}

function drawCraftMeter(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  craftPoints: number,
): void {
  const barX = 758;
  const barW = 24;
  const topY = 148;
  const barH = 334;
  const botY = topY + barH;

  const meterBg = drawPanel(scene, barX, 312, 58, 480, {
    fill: UI_THEME.bgPanel,
    border: UI_THEME.borderSlate,
    radius: 10,
  });
  container.add(meterBg);

  const title = scene.add
    .text(barX, 108, t('craft.title').includes('LÒ') ? 'CHẤT\nLƯỢNG' : 'RESULT\nQUALITY', {
      fontFamily: UI_FONT,
      fontSize: '9.5px',
      fontStyle: 'bold',
      color: UI_THEME.goldText,
      align: 'center',
    })
    .setOrigin(0.5);
  container.add(title);

  const trackBg = scene.add.rectangle(barX, topY + barH / 2, barW, barH, 0x0b0d11, 1).setStrokeStyle(1.5, UI_THEME.borderSlate);
  container.add(trackBg);

  const g = scene.add.graphics();
  const zones: Array<{ min: number; max: number; col: number }> = [
    { min: CRAFT_THRESHOLDS.common, max: CRAFT_THRESHOLDS.uncommon, col: TIER_COLORS.common },
    { min: CRAFT_THRESHOLDS.uncommon, max: CRAFT_THRESHOLDS.rare, col: TIER_COLORS.uncommon },
    { min: CRAFT_THRESHOLDS.rare, max: CRAFT_THRESHOLDS.legendary, col: TIER_COLORS.rare },
    { min: CRAFT_THRESHOLDS.legendary, max: CRAFT_MAX_POINTS, col: TIER_COLORS.legendary },
  ];

  for (const z of zones) {
    const y0 = botY - (z.max / CRAFT_MAX_POINTS) * barH;
    const y1 = botY - (z.min / CRAFT_MAX_POINTS) * barH;
    g.fillStyle(z.col, 0.22);
    g.fillRect(barX - barW / 2 + 1, y0, barW - 2, Math.max(1, y1 - y0));
    g.lineStyle(1, 0x090b0e, 0.9);
    g.lineBetween(barX - barW / 2, y1, barX + barW / 2, y1);
  }

  const ratio = Math.max(0, Math.min(1, craftPoints / CRAFT_MAX_POINTS));
  const fillH = Math.round(barH * ratio);
  const tier = getCraftTierForPoints(craftPoints);
  const fillCol = tier ? TIER_COLORS[tier] : 0x9aa2a8;
  if (fillH > 0) {
    g.fillStyle(fillCol, 0.95);
    g.fillRect(barX - barW / 2 + 2, botY - fillH, barW - 4, fillH);
    g.fillStyle(0xffffff, 0.25);
    g.fillRect(barX - barW / 2 + 3, botY - fillH, 4, fillH);
  }

  const ptrY = botY - ratio * barH;
  g.lineStyle(2, 0xffe484, 1);
  g.lineBetween(barX - barW / 2 - 2, ptrY, barX + barW / 2 + 2, ptrY);
  container.add(g);

  const ptsLbl = scene.add
    .text(barX, 514, `${craftPoints.toLocaleString()}`, {
      fontFamily: 'monospace',
      fontSize: '10.5px',
      fontStyle: 'bold',
      color: UI_THEME.goldText,
    })
    .setOrigin(0.5);
  fitTextToWidth(ptsLbl, 50);
  container.add(ptsLbl);
}

export function renderCraftPanel(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  params: {
    selectedItem: EquipmentDef;
    ownedQty: number;
    consumeQty: number;
    craftPoints: number;
    onChangeQty: (nextQty: number) => void;
    onConsume: () => void;
    onCraft: () => void;
  },
): void {
  const { selectedItem, ownedQty, consumeQty, craftPoints, onChangeQty, onConsume, onCraft } = params;
  const cx = 616;

  const panel = drawPanel(scene, cx, 312, 208, 480, {
    fill: UI_THEME.bgPanel,
    border: UI_THEME.borderGold,
    radius: 10,
    rivets: true,
  });
  const title = scene.add
    .text(cx, 96, t('craft.title'), {
      fontFamily: UI_FONT,
      fontSize: '14px',
      fontStyle: 'bold',
      color: UI_THEME.goldText,
    })
    .setOrigin(0.5);
  fitTextToWidth(title, 184);

  const consumeCard = drawPanel(scene, cx, 238, 184, 210, {
    fill: UI_THEME.bgCard,
    border: UI_THEME.borderSlate,
    radius: 8,
  });
  const consumeHdr = scene.add
    .text(cx, 148, t('craft.title').includes('LÒ') ? 'VẬT PHẨM HIẾN TẾ' : 'ITEM TO CONSUME', {
      fontFamily: UI_FONT,
      fontSize: '10px',
      fontStyle: 'bold',
      color: UI_THEME.textMuted,
    })
    .setOrigin(0.5);
  container.add([panel, title, consumeCard, consumeHdr]);

  const previewTile = createItemTile(scene, {
    x: cx,
    y: 194,
    size: 52,
    item: selectedItem,
    qty: ownedQty,
    selected: ownedQty > 0,
  });
  if (ownedQty <= 0) previewTile.setAlpha(0.5);
  container.add(previewTile);

  const safeQty = ownedQty > 0 ? Math.max(1, Math.min(ownedQty, consumeQty)) : 0;
  const downBtn = createMedievalButton(scene, cx - 58, 246, 26, 24, '−', () => onChangeQty(Math.max(1, safeQty - 1)), {
    variant: 'secondary',
    fontSize: '12px',
    disabled: safeQty <= 1,
  });
  const qtyTxt = scene.add
    .text(cx - 24, 246, `${safeQty}`, { fontFamily: 'monospace', fontSize: '14px', fontStyle: 'bold', color: '#ffffff' })
    .setOrigin(0.5);
  const upBtn = createMedievalButton(scene, cx + 10, 246, 26, 24, '+', () => onChangeQty(Math.min(ownedQty, safeQty + 1)), {
    variant: 'secondary',
    fontSize: '12px',
    disabled: ownedQty <= 0 || safeQty >= ownedQty,
  });
  const maxBtn = createMedievalButton(scene, cx + 52, 246, 42, 24, t('craft.maxBtn'), () => onChangeQty(ownedQty), {
    variant: 'secondary',
    fontSize: '9px',
    disabled: ownedQty <= 0 || safeQty >= ownedQty,
  });

  const unitVal = getItemCraftValue(selectedItem);
  const gainPts = Math.min(CRAFT_MAX_POINTS - craftPoints, unitVal * safeQty);
  const gainStr =
    craftPoints >= CRAFT_MAX_POINTS
      ? t('craft.meterFull')
      : safeQty > 0
        ? t('craft.gainPreview', { pts: gainPts.toLocaleString() })
        : t('craft.selectPrompt');
  const gainTxt = scene.add
    .text(cx, 274, gainStr, {
      fontFamily: UI_FONT,
      fontSize: '9.5px',
      color: craftPoints >= CRAFT_MAX_POINTS ? '#ffcf6e' : safeQty > 0 ? '#9cf0a8' : UI_THEME.textMuted,
    })
    .setOrigin(0.5);
  fitTextToWidth(gainTxt, 172);

  const canConsume = safeQty > 0 && craftPoints < CRAFT_MAX_POINTS;
  const consumeBtn = createMedievalButton(scene, cx, 312, 160, 34, t('craft.consumeBtn'), onConsume, {
    variant: 'danger',
    fontSize: '11px',
    disabled: !canConsume,
  });

  const tier = getCraftTierForPoints(craftPoints);
  const tierTxt = scene.add
    .text(cx, 384, tierLabel(tier), {
      fontFamily: UI_FONT,
      fontSize: '11px',
      fontStyle: 'bold',
      color: tier === 'legendary' ? '#ffbe4d' : tier === 'rare' ? '#78b4ff' : tier === 'uncommon' ? '#7ee08f' : UI_THEME.textMuted,
    })
    .setOrigin(0.5);
  fitTextToWidth(tierTxt, 180);

  const craftLabel = tier ? t('craft.craftBtn', { tier: t(`rarity.${tier}`).toUpperCase() }) : t('craft.craftDisabled');
  const craftBtn = createMedievalButton(scene, cx, 456, 176, 68, craftLabel, onCraft, {
    variant: 'primary',
    fontSize: '12px',
    disabled: !tier,
  });

  container.add([
    downBtn.container, qtyTxt, upBtn.container, maxBtn.container,
    gainTxt, consumeBtn.container, tierTxt, craftBtn.container,
  ]);
  drawCraftMeter(scene, container, craftPoints);
}
