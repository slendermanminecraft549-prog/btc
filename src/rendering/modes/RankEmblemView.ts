import Phaser from 'phaser';
import { getPvpRankTier, PVP_METER_MAX, PVP_METER_MIN } from '../../data/ranking.data';
import { ensureSvgTexture } from '../DynamicSvgLoader';
import { UI_FONT } from '../SwfAssetCatalog';
import { computePhysicalViewport } from '../ViewportManager';

export function createModalOverlay(
  scene: Phaser.Scene,
  depth = 780,
  alpha = 0.72,
): Phaser.GameObjects.Container {
  const vp = computePhysicalViewport();
  const overlay = scene.add.container(0, 0).setDepth(depth);
  const dim = scene.add
    .rectangle(400, 300, Math.max(820, vp.worldW + 40), Math.max(620, vp.worldH + 40), 0x090706, alpha)
    .setInteractive();
  overlay.add(dim);
  return overlay;
}

export const SKULL_ASSETS = {
  silver: { key: 'ui_skull_silver', url: 'assets/ui_vectors/skull_silver.svg' },
  gold: { key: 'ui_skull_gold', url: 'assets/ui_vectors/skull_gold.svg' },
} as const;

export function createSvgBadge(
  scene: Phaser.Scene,
  x: number,
  y: number,
  size: number,
  key: string,
  url: string,
  fallbackColor = 0x5c4734,
): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y);
  const bg = scene.add.circle(0, 0, size * 0.44, fallbackColor, 0.4).setStrokeStyle(1, 0xc49c54, 0.7);
  const img = scene.add.image(0, 0, '__DEFAULT').setVisible(false);
  c.add([bg, img]);

  const apply = () => {
    if (!c.active || !scene.textures.exists(key)) return;
    bg.setVisible(false);
    img.setTexture(key).setDisplaySize(size, size).setVisible(true);
  };
  if (ensureSvgTexture(scene, key, url, apply, 2)) apply();
  return c;
}

export function createRankEmblemSprite(
  scene: Phaser.Scene,
  x: number,
  y: number,
  size: number,
  rank: number,
): Phaser.GameObjects.Container {
  const tier = getPvpRankTier(rank);
  const colorNum = Number.parseInt(tier.colorHex.replace('#', ''), 16) || 0x997755;
  return createSvgBadge(scene, x, y, size, tier.emblemKey, tier.emblemUrl, colorNum);
}

export function createSkullSprite(
  scene: Phaser.Scene,
  x: number,
  y: number,
  size: number,
  kind: 'silver' | 'gold',
): Phaser.GameObjects.Container {
  const asset = SKULL_ASSETS[kind];
  return createSvgBadge(scene, x, y, size, asset.key, asset.url, kind === 'gold' ? 0xe5b842 : 0xb8c4d0);
}

// Draws exact 21-notch SWF rankScoreView (-10..0..+10) progress meter
export function drawRankScoreMeter(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  rankCount: number,
  showLabels = false,
): Phaser.GameObjects.Container {
  const container = scene.add.container(x, y);
  const clamped = Math.max(PVP_METER_MIN, Math.min(PVP_METER_MAX, Math.round(rankCount)));
  const notchCount = 21; // -10 .. +10
  const pad = 4;
  const innerW = width - pad * 2;
  const slotW = innerW / notchCount;

  const frame = scene.add
    .rectangle(0, 0, width, height, 0x17110d, 0.95)
    .setStrokeStyle(1.5, 0xc49c54, 0.95);
  container.add(frame);

  for (let i = 0; i < notchCount; i += 1) {
    const val = i - 10;
    const nx = -innerW / 2 + slotW * (i + 0.5);
    const active =
      val === 0
        ? clamped === 0
        : val > 0
          ? clamped >= val
          : clamped <= val;
    let fillCol = 0x2d231c;
    if (active) {
      fillCol = val === 0 ? 0xf2c94c : val > 0 ? 0x45b864 : 0xd64545;
    } else if (val === 0) {
      fillCol = 0x5c4b2b;
    }
    const bar = scene.add.rectangle(nx, 0, Math.max(2, slotW - 1.5), height - 6, fillCol, 1);
    container.add(bar);
  }

  // Needle marker at current rankCount
  const needleX = -innerW / 2 + slotW * (clamped + 10 + 0.5);
  const needle = scene.add.rectangle(needleX, 0, 3, height + 4, 0xfff3b0, 1).setStrokeStyle(1, 0x1a110a);
  container.add(needle);

  if (showLabels) {
    const style: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: UI_FONT,
      fontSize: '9px',
      fontStyle: 'bold',
      color: '#dfd2bc',
    };
    container.add([
      scene.add.text(-width / 2, height / 2 + 7, '-10', { ...style, color: '#ef7b7b' }).setOrigin(0, 0),
      scene.add.text(0, height / 2 + 7, '0', { ...style, color: '#ffe07d' }).setOrigin(0.5, 0),
      scene.add.text(width / 2, height / 2 + 7, '+10', { ...style, color: '#7ee69a' }).setOrigin(1, 0),
    ]);
  }
  return container;
}
