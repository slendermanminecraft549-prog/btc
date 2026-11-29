import Phaser from 'phaser';
import { UI_FONT } from './SwfAssetCatalog';

export const UI_THEME = {
  bgDeep: 0x0e1014,
  bgPanel: 0x161920,
  bgPanelAlt: 0x1d222b,
  bgCard: 0x202631,
  bgCardHover: 0x2a3240,
  bgHeader: 0x12151b,
  borderDark: 0x090b0e,
  borderSlate: 0x3b4454,
  borderGold: 0xc9a155,
  borderGoldBright: 0xf0c975,
  goldText: '#f5d27a',
  textPrimary: '#f2ead8',
  textMuted: '#a6adba',
  textDim: '#6d7584',
  accentPrimary: 0x7c5321,
  accentPrimaryHover: 0x9c6a2b,
  accentSuccess: 0x245e3c,
  accentSuccessHover: 0x2f7a4e,
  accentDanger: 0x6e2424,
  accentDangerHover: 0x8f3030,
  accentSecondary: 0x262d38,
  accentSecondaryHover: 0x333c4b,
} as const;

export type UiButtonVariant = 'primary' | 'secondary' | 'danger' | 'success' | 'tab';

export interface VariantPalette {
  bg: number;
  hover: number;
  border: number;
  text: string;
}

export const BUTTON_PALETTES: Record<UiButtonVariant, VariantPalette> = {
  primary: {
    bg: UI_THEME.accentPrimary,
    hover: UI_THEME.accentPrimaryHover,
    border: UI_THEME.borderGold,
    text: '#fff2cc',
  },
  secondary: {
    bg: UI_THEME.accentSecondary,
    hover: UI_THEME.accentSecondaryHover,
    border: UI_THEME.borderSlate,
    text: UI_THEME.textPrimary,
  },
  danger: {
    bg: UI_THEME.accentDanger,
    hover: UI_THEME.accentDangerHover,
    border: 0xb85656,
    text: '#ffe4e4',
  },
  success: {
    bg: UI_THEME.accentSuccess,
    hover: UI_THEME.accentSuccessHover,
    border: 0x56b87b,
    text: '#e4ffef',
  },
  tab: {
    bg: 0x1b2029,
    hover: 0x28303d,
    border: 0x3d4656,
    text: '#d4d9e2',
  },
};

export function fitTextToWidth(txt: Phaser.GameObjects.Text, maxWidth: number): void {
  txt.setScale(1);
  if (maxWidth <= 8) return;
  const w = txt.width;
  if (w > maxWidth) {
    txt.setScale(Math.max(0.58, maxWidth / w));
  }
}

export function drawCoinIcon(scene: Phaser.Scene, x: number, y: number, r = 7): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics({ x, y });
  g.fillStyle(0xb88628, 1);
  g.fillCircle(0, 0, r);
  g.fillStyle(0xf5cf62, 1);
  g.fillCircle(-0.6, -0.6, r * 0.78);
  g.lineStyle(1.2, 0xffeaa0, 0.9);
  g.strokeCircle(0, 0, r * 0.62);
  g.fillStyle(0x9a6d16, 1);
  g.fillRect(-1, -r * 0.42, 2, r * 0.84);
  return g;
}

export function drawGoldBadge(
  scene: Phaser.Scene,
  x: number,
  y: number,
  amount: number,
  w = 106,
  h = 28,
  unlimited = false,
): Phaser.GameObjects.Container {
  const bg = scene.add.graphics();
  bg.fillStyle(0x0b0d11, 0.96);
  bg.fillRoundedRect(-w / 2, -h / 2, w, h, 6);
  bg.lineStyle(1.4, UI_THEME.borderGold, 0.9);
  bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 6);

  const coin = drawCoinIcon(scene, -w / 2 + 15, 0, 7);
  const txt = scene.add
    .text(w / 2 - 10, 0, unlimited ? '∞' : `${amount}`, {
      fontFamily: UI_FONT,
      fontSize: unlimited ? '16px' : '13px',
      fontStyle: 'bold',
      color: UI_THEME.goldText,
      stroke: '#0a0c0f',
      strokeThickness: 2.5,
    })
    .setOrigin(1, 0.5);
  fitTextToWidth(txt, w - 34);

  return scene.add.container(x, y, [bg, coin, txt]);
}

export function showClampedTooltip(
  scene: Phaser.Scene,
  cx: number,
  cy: number,
  bh: number,
  text: string,
): Phaser.GameObjects.Container {
  const tmp = scene.add
    .text(0, 0, text, {
      fontFamily: UI_FONT,
      fontSize: '10.5px',
      fontStyle: 'bold',
      color: '#f7e6bf',
    })
    .setOrigin(0.5);
  const tw = Math.max(76, Math.ceil(tmp.width + 18));
  const th = 22;
  const tx = Phaser.Math.Clamp(cx, tw / 2 + 8, 800 - tw / 2 - 8);
  const preferBelow = cy + bh / 2 + 18;
  const ty = preferBelow + th / 2 > 594 ? cy - bh / 2 - 16 : preferBelow;

  const bg = scene.add.graphics();
  bg.fillStyle(0x0d1015, 0.96);
  bg.fillRoundedRect(-tw / 2, -th / 2, tw, th, 5);
  bg.lineStyle(1, UI_THEME.borderGold, 0.9);
  bg.strokeRoundedRect(-tw / 2, -th / 2, tw, th, 5);
  return scene.add.container(tx, ty, [bg, tmp]).setDepth(960);
}
