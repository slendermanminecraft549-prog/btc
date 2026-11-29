import Phaser from 'phaser';
import type { BoosterPackDef, BoosterSetMeta, BoosterTier } from '../data/boosters.data';
import { getEquipment } from '../data/itemsExtra.data';
import { getBoosterPackName, t } from '../i18n';
import { getItemName } from '../i18n/itemFormatter';
import { createItemTile } from './EquipmentIcon';
import { ensureImageTexture } from './DynamicSvgLoader';
import { createMedievalButton, drawParchmentPanel } from './MedievalUi';
import { UI_FONT } from './SwfAssetCatalog';
import { SWF_UI_BITMAPS } from './SwfStageIcons';

const TIER_PALETTE: Record<BoosterTier, { border: number; header: string; fill: number; badgeBg: number }> = {
  stone: { border: 0x9e9a92, header: '#d7d2c8', fill: 0x242120, badgeBg: 0x45413c },
  iron: { border: 0x7ca3c4, header: '#b8dcff', fill: 0x1c232b, badgeBg: 0x2a4054 },
  steel: { border: 0x72c2ff, header: '#9be0ff', fill: 0x1b2633, badgeBg: 0x244c70 },
  gold: { border: 0xf5c542, header: '#ffe680', fill: 0x2e2314, badgeBg: 0x6e4f16 },
  daily: { border: 0xd4ad5e, header: '#ffe082', fill: 0x261c17, badgeBg: 0x5c3e1b },
};

export function renderBoosterPackCard(
  scene: Phaser.Scene,
  opts: {
    x: number;
    y: number;
    pack: BoosterPackDef;
    setMeta: BoosterSetMeta;
    playerGold: number;
    onBuy: (pack: BoosterPackDef) => void;
  },
): Phaser.GameObjects.Container {
  const { x, y, pack, setMeta, playerGold, onBuy } = opts;
  const pal = TIER_PALETTE[pack.tier];
  const container = scene.add.container(x, y);

  const cardBg = drawParchmentPanel(scene, 0, 0, 174, 170, pal.fill, pal.border, 0.96);
  cardBg.setStrokeStyle(pack.tier === 'gold' ? 3 : 2, pal.border, 1);
  container.add(cardBg);

  const totalCards = pack.nbCommon + pack.nbUncommon + pack.nbRare + pack.nbLegendary;
  const badgeColor = pack.format === 'starter' ? '#ffe082' : '#d8d2c6';

  const attachSetArt = () => {
    if (!container.active || !scene.textures.exists(setMeta.artKey)) return;
    const art = scene.add.image(-36, -48, setMeta.artKey).setDisplaySize(50, 44);
    const frame = scene.add.rectangle(-36, -48, 54, 48).setStrokeStyle(2, pal.border);
    container.add([art, frame]);
  };
  if (scene.textures.exists(setMeta.artKey)) {
    attachSetArt();
  } else if (SWF_UI_BITMAPS[setMeta.artKey]) {
    ensureImageTexture(scene, setMeta.artKey, SWF_UI_BITMAPS[setMeta.artKey], attachSetArt);
  }

  const formatPill = scene.add.rectangle(36, -58, 74, 19, pal.badgeBg, 0.95).setStrokeStyle(1, pal.border);
  const formatTxt = scene.add
    .text(36, -58, t('shop.cardsCount', { count: totalCards }), {
      fontFamily: UI_FONT,
      fontSize: '9.5px',
      fontStyle: 'bold',
      color: badgeColor,
    })
    .setOrigin(0.5);

  const typeTxt = scene.add
    .text(36, -37, pack.format === 'starter' ? t('shop.formatStarter') : t('shop.formatBooster'), {
      fontFamily: UI_FONT,
      fontSize: '9px',
      fontStyle: 'bold',
      color: pal.header,
    })
    .setOrigin(0.5);

  const titleTxt = scene.add
    .text(0, -12, getBoosterPackName(pack), {
      fontFamily: UI_FONT,
      fontSize: '12.5px',
      fontStyle: 'bold',
      color: pal.header,
      align: 'center',
    })
    .setOrigin(0.5);

  container.add([formatPill, formatTxt, typeTxt, titleTxt]);

  const rarRows: ReadonlyArray<{ label: string; count: number; color: string; xOff: number; yOff: number }> = [
    { label: t('rarity.common'), count: pack.nbCommon, color: '#cbb89d', xOff: -42, yOff: 11 },
    { label: t('rarity.uncommon'), count: pack.nbUncommon, color: '#6ee787', xOff: 42, yOff: 11 },
    { label: t('rarity.rare'), count: pack.nbRare, color: '#6cb6ff', xOff: -42, yOff: 30 },
    { label: t('rarity.legendary'), count: pack.nbLegendary, color: '#ffb74d', xOff: 42, yOff: 30 },
  ];

  for (const r of rarRows) {
    const active = r.count > 0;
    const pill = scene.add
      .rectangle(r.xOff, r.yOff, 78, 16, active ? 0x161210 : 0x1e1916, active ? 0.92 : 0.78)
      .setStrokeStyle(1, active ? pal.border : 0x574b42, 0.85);
    const txt = scene.add
      .text(r.xOff, r.yOff, `${r.label}: ×${r.count}`, {
        fontFamily: UI_FONT,
        fontSize: '8.5px',
        fontStyle: active ? 'bold' : 'normal',
        color: active ? r.color : '#cbbba9',
      })
      .setOrigin(0.5);
    container.add([pill, txt]);
  }

  const canAfford = playerGold >= pack.cost;
  const buyBtn = createMedievalButton(
    scene,
    0,
    60,
    148,
    30,
    t('shop.buyBtn', { cost: pack.cost.toLocaleString() }),
    () => onBuy(pack),
    {
      bg: pack.tier === 'gold' ? 0x875815 : 0x6b4319,
      hover: pack.tier === 'gold' ? 0xb3761e : 0x8f5922,
      border: pal.border,
      fontSize: '11.5px',
      disabled: !canAfford,
    },
  );
  container.add(buyBtn.container);

  return container;
}

function renderFeaturedDailyCard(
  scene: Phaser.Scene,
  x: number,
  y: number,
  tag: string,
  tagColor: string,
  pack: BoosterPackDef,
  playerGold: number,
  onBuy: (pack: BoosterPackDef) => void,
): Phaser.GameObjects.Container {
  const container = scene.add.container(x, y);
  const bg = drawParchmentPanel(scene, 0, 0, 368, 78, 0x221915, 0xd4ad5e, 0.96);
  container.add(bg);

  const reward = pack.fixedItems?.[0];
  const itemDef = reward ? getEquipment(reward.itemId) : undefined;
  const creatureName = itemDef ? getItemName(itemDef) : undefined;
  if (itemDef) {
    const tile = createItemTile(scene, {
      x: -144,
      y: 0,
      size: 56,
      item: itemDef,
      qty: reward?.qty,
    });
    container.add(tile);
  }

  const tagTxt = scene.add
    .text(-104, -22, tag, {
      fontFamily: UI_FONT,
      fontSize: '10px',
      fontStyle: 'bold',
      color: tagColor,
    })
    .setOrigin(0, 0.5);

  const packTitle = getBoosterPackName(pack, undefined, creatureName);
  const nameTxt = scene.add
    .text(-104, -2, `${packTitle} ×${reward?.qty ?? 1}`, {
      fontFamily: UI_FONT,
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#faefd8',
    })
    .setOrigin(0, 0.5);

  const descTxt = scene.add
    .text(-104, 18, creatureName ? t('shop.creatureRace', { name: creatureName }) : t('shop.specialCreature'), {
      fontFamily: UI_FONT,
      fontSize: '10px',
      color: '#cfc1ae',
    })
    .setOrigin(0, 0.5);

  const buyBtn = createMedievalButton(
    scene,
    118,
    0,
    114,
    38,
    `${pack.cost.toLocaleString()} G`,
    () => onBuy(pack),
    {
      bg: 0x73491c,
      hover: 0x996226,
      fontSize: '12px',
      disabled: playerGold < pack.cost,
    },
  );

  container.add([tagTxt, nameTxt, descTxt, buyBtn.container]);
  return container;
}

export function renderDailyWeeklyStrip(
  scene: Phaser.Scene,
  opts: {
    y: number;
    dailyPack: BoosterPackDef;
    weeklyPack: BoosterPackDef;
    playerGold: number;
    onBuy: (pack: BoosterPackDef) => void;
  },
): Phaser.GameObjects.Container {
  const root = scene.add.container(0, 0);
  const dailyCard = renderFeaturedDailyCard(
    scene,
    206,
    opts.y,
    t('shop.dailyTag'),
    '#9cf0a8',
    opts.dailyPack,
    opts.playerGold,
    opts.onBuy,
  );
  const weeklyCard = renderFeaturedDailyCard(
    scene,
    594,
    opts.y,
    t('shop.weeklyTag'),
    '#ffd86b',
    opts.weeklyPack,
    opts.playerGold,
    opts.onBuy,
  );
  root.add([dailyCard, weeklyCard]);
  return root;
}
