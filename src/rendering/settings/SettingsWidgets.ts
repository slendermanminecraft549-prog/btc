import Phaser from 'phaser';
import { t } from '../../i18n';
import { gameAudio } from '../AudioManager';
import { createMedievalButton, drawParchmentPanel } from '../MedievalUi';
import { UI_FONT } from '../SwfAssetCatalog';

export function createVolumeSlider(
  scene: Phaser.Scene,
  opts: {
    x: number;
    y: number;
    width: number;
    label: string;
    value: number;
    enabled: boolean;
    onChange: (val: number) => void;
    onToggle: () => void;
    onRelease?: () => void;
  },
): Phaser.GameObjects.Container {
  const root = scene.add.container(opts.x, opts.y);
  let curVal = Math.min(1, Math.max(0, opts.value));
  let curEnabled = opts.enabled;
  let dragging = false;

  const lbl = scene.add
    .text(-opts.width * 0.5, -16, opts.label, {
      fontFamily: UI_FONT,
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#f5dca8',
    })
    .setOrigin(0, 0.5);

  const toggleBtn = createMedievalButton(
    scene,
    -opts.width * 0.5 + 28,
    8,
    56,
    24,
    curEnabled ? t('common.on') : t('common.off'),
    () => {
      curEnabled = !curEnabled;
      opts.onToggle();
      refreshVisual();
    },
    {
      bg: curEnabled ? 0x2e6b34 : 0x5c2622,
      hover: curEnabled ? 0x3f8f47 : 0x7d3530,
      fontSize: '10px',
    },
  );

  const trackW = opts.width - 122;
  const trackX = -opts.width * 0.5 + 68;
  const trackBg = scene.add
    .rectangle(trackX, 8, trackW, 12, 0x140e0b, 1)
    .setOrigin(0, 0.5)
    .setStrokeStyle(1.5, 0x8a6d3b);
  const trackFill = scene.add
    .rectangle(trackX + 1, 8, Math.max(0, (trackW - 2) * curVal), 8, 0xd9a84e, 1)
    .setOrigin(0, 0.5);
  const knob = scene.add
    .circle(trackX + trackW * curVal, 8, 8, 0xffe082, 1)
    .setStrokeStyle(2, 0x3b2511);

  const pctTxt = scene.add
    .text(trackX + trackW + 10, 8, `${Math.round(curVal * 100)}%`, {
      fontFamily: 'monospace',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#ffe082',
    })
    .setOrigin(0, 0.5);

  const hit = scene.add
    .rectangle(trackX + trackW * 0.5, 8, trackW + 14, 24, 0xffffff, 0.001)
    .setInteractive({ useHandCursor: true });

  const refreshVisual = () => {
    toggleBtn.label.setText(curEnabled ? t('common.on') : t('common.off'));
    toggleBtn.setActive(curEnabled);
    trackFill.setDisplaySize(Math.max(0, (trackW - 2) * curVal), 8);
    trackFill.setFillStyle(curEnabled ? 0xd9a84e : 0x6b5f55, 1);
    knob.setPosition(trackX + trackW * curVal, 8);
    knob.setFillStyle(curEnabled ? 0xffe082 : 0x998d82, 1);
    pctTxt.setText(`${Math.round(curVal * 100)}%`);
    pctTxt.setColor(curEnabled ? '#ffe082' : '#9c8f84');
  };

  const updateFromWorldX = (worldX: number) => {
    const localX = worldX - opts.x - trackX;
    curVal = Math.min(1, Math.max(0, Math.round((localX / trackW) * 100) / 100));
    refreshVisual();
    opts.onChange(curVal);
  };

  hit.on('pointerdown', (p: Phaser.Input.Pointer) => {
    dragging = true;
    updateFromWorldX(p.worldX);
  });

  const onMove = (p: Phaser.Input.Pointer) => {
    if (dragging && p.isDown) updateFromWorldX(p.worldX);
  };
  const onUp = () => {
    if (!dragging) return;
    dragging = false;
    opts.onRelease?.();
  };

  scene.input.on('pointermove', onMove);
  scene.input.on('pointerup', onUp);
  root.once('destroy', () => {
    scene.input.off('pointermove', onMove);
    scene.input.off('pointerup', onUp);
  });

  root.add([lbl, toggleBtn.container, trackBg, trackFill, knob, pctTxt, hit]);
  refreshVisual();
  return root;
}

export function createArrowSelector(
  scene: Phaser.Scene,
  opts: {
    x: number;
    y: number;
    width: number;
    valueText: string;
    onPrev: () => void;
    onNext: () => void;
  },
): Phaser.GameObjects.Container {
  const root = scene.add.container(opts.x, opts.y);
  const box = drawParchmentPanel(scene, 0, 0, opts.width, 28, 0x17110d, 0x8f7142, 0.96);
  const txt = scene.add
    .text(0, 0, opts.valueText, {
      fontFamily: UI_FONT,
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#ffe082',
    })
    .setOrigin(0.5);

  const prevBtn = createMedievalButton(
    scene,
    -opts.width * 0.5 + 16,
    0,
    28,
    26,
    '◀',
    () => {
      gameAudio.playSfx(scene, 'SFX_ONCLICK', 0.35);
      opts.onPrev();
    },
    { fontSize: '10px' },
  );
  const nextBtn = createMedievalButton(
    scene,
    opts.width * 0.5 - 16,
    0,
    28,
    26,
    '▶',
    () => {
      gameAudio.playSfx(scene, 'SFX_ONCLICK', 0.35);
      opts.onNext();
    },
    { fontSize: '10px' },
  );

  root.add([box, txt, prevBtn.container, nextBtn.container]);
  return root;
}
