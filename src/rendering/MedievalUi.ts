import Phaser from 'phaser';
import { gameAudio } from './AudioManager';
import { UI_FONT } from './SwfAssetCatalog';
import { BUTTON_PALETTES, fitTextToWidth, showClampedTooltip, UI_THEME, type UiButtonVariant } from './UiTheme';

export interface MedievalBtnOpts {
  variant?: UiButtonVariant;
  bg?: number;
  hover?: number;
  border?: number;
  textColor?: string;
  fontSize?: string;
  disabled?: boolean;
  tooltip?: string;
  radius?: number;
  autoFitText?: boolean;
}

export interface MedievalBtn {
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  setEnabled: (enabled: boolean) => void;
  setActive: (active: boolean) => void;
  setText: (next: string) => void;
}

export interface UiPanelOpts {
  fill?: number;
  border?: number;
  alpha?: number;
  radius?: number;
  accentTop?: boolean;
  rivets?: boolean;
}

export function drawPanel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: UiPanelOpts = {},
): Phaser.GameObjects.Container {
  const fill = opts.fill ?? UI_THEME.bgPanel;
  const border = opts.border ?? UI_THEME.borderSlate;
  const alpha = opts.alpha ?? 0.96;
  const r = opts.radius ?? 8;
  const hw = w / 2;
  const hh = h / 2;

  const g = scene.add.graphics();
  g.fillStyle(UI_THEME.borderDark, 0.72);
  g.fillRoundedRect(-hw - 2, -hh - 2, w + 4, h + 4, r + 2);
  g.fillStyle(fill, alpha);
  g.fillRoundedRect(-hw, -hh, w, h, r);
  g.lineStyle(1.5, border, 0.95);
  g.strokeRoundedRect(-hw, -hh, w, h, r);

  if (opts.accentTop !== false) {
    g.lineStyle(1, 0xffffff, 0.1);
    g.lineBetween(-hw + r, -hh + 1.5, hw - r, -hh + 1.5);
  }
  if (opts.rivets) {
    const rx = hw - 9;
    const ry = hh - 9;
    for (const [bx, by] of [[-rx, -ry], [rx, -ry], [-rx, ry], [rx, ry]]) {
      g.fillStyle(0x0b0d10, 1);
      g.fillCircle(bx, by, 3);
      g.fillStyle(0x7c8594, 0.9);
      g.fillCircle(bx - 0.5, by - 0.5, 1.8);
    }
  }
  return scene.add.container(x, y, [g]);
}

export function drawParchmentPanel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: number = UI_THEME.bgPanel,
  border: number = UI_THEME.borderSlate,
  alpha = 0.95,
): Phaser.GameObjects.Rectangle {
  const rect = scene.add.rectangle(x, y, w, h, fill, alpha);
  rect.setStrokeStyle(1.8, border, 1);
  return rect;
}

export function drawSwfMetalPanel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: number = UI_THEME.bgPanel,
): Phaser.GameObjects.Container {
  return drawPanel(scene, x, y, w, h, {
    fill,
    border: UI_THEME.borderGold,
    alpha: 0.97,
    radius: 10,
    rivets: true,
  });
}

export function createMedievalButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  onClick: () => void,
  opts: MedievalBtnOpts = {},
): MedievalBtn {
  const pal = BUTTON_PALETTES[opts.variant ?? 'secondary'];
  const bgCol = opts.bg ?? pal.bg;
  const hoverCol = opts.hover ?? pal.hover;
  const borderCol = opts.border ?? pal.border;
  const baseTextCol = opts.textColor ?? pal.text;
  const r = opts.radius ?? Math.min(7, Math.floor(h * 0.25));
  const autoFit = opts.autoFitText !== false;

  let enabled = !opts.disabled;
  let active = false;
  let hovered = false;
  let tipObj: Phaser.GameObjects.Container | null = null;

  const g = scene.add.graphics();
  const label = scene.add
    .text(0, 0, text, {
      fontFamily: UI_FONT,
      fontSize: opts.fontSize ?? '12px',
      fontStyle: 'bold',
      color: baseTextCol,
      stroke: '#0b0d10',
      strokeThickness: 2.5,
      align: 'center',
    })
    .setOrigin(0.5);
  if (autoFit) fitTextToWidth(label, w - 12);

  const container = scene.add.container(x, y, [g, label]);
  container.setSize(w, h);
  container.setInteractive({ useHandCursor: true });

  const hideTip = () => {
    tipObj?.destroy(true);
    tipObj = null;
  };

  const drawState = () => {
    g.clear();
    const hw = w / 2;
    const hh = h / 2;
    g.fillStyle(0x090b0e, 0.9);
    g.fillRoundedRect(-hw - 1.5, -hh - 1.5, w + 3, h + 3, r + 1.5);

    if (!enabled) {
      g.fillStyle(0x1b1e24, 0.92);
      g.fillRoundedRect(-hw, -hh, w, h, r);
      g.lineStyle(1.2, 0x353b45, 0.9);
      g.strokeRoundedRect(-hw, -hh, w, h, r);
      label.setColor('#6f7682');
      return;
    }

    const fill = active ? 0x805722 : hovered ? hoverCol : bgCol;
    const stroke = active ? UI_THEME.borderGoldBright : hovered ? UI_THEME.borderGold : borderCol;
    g.fillStyle(fill, 1);
    g.fillRoundedRect(-hw, -hh, w, h, r);
    g.lineStyle(active ? 1.8 : 1.3, stroke, 1);
    g.strokeRoundedRect(-hw, -hh, w, h, r);

    g.lineStyle(1, 0xffffff, active ? 0.24 : 0.14);
    g.lineBetween(-hw + r, -hh + 1.5, hw - r, -hh + 1.5);
    label.setColor(active ? '#fff7d6' : baseTextCol);
  };

  container.on('pointerover', () => {
    if (!enabled) return;
    hovered = true;
    drawState();
    gameAudio.playSfx(scene, 'SFX_ROLLOVER', 0.18);
    if (opts.tooltip && !tipObj) {
      tipObj = showClampedTooltip(scene, x, y, h, opts.tooltip);
    }
  });
  container.on('pointerout', () => {
    hovered = false;
    container.setScale(1);
    hideTip();
    drawState();
  });
  container.on('pointerdown', () => {
    if (enabled) container.setScale(0.96);
  });
  container.on('pointerup', () => {
    container.setScale(1);
    hideTip();
    if (!enabled) return;
    gameAudio.playSfx(scene, 'SFX_ONCLICK', 0.45);
    onClick();
  });
  container.once('destroy', hideTip);

  drawState();

  return {
    container,
    bg: g,
    label,
    setEnabled(next: boolean) {
      enabled = next;
      if (!enabled) hovered = false;
      drawState();
    },
    setActive(next: boolean) {
      active = next;
      drawState();
    },
    setText(next: string) {
      label.setText(next);
      if (autoFit) fitTextToWidth(label, w - 12);
    },
  };
}
