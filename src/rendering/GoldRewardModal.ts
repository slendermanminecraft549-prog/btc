import Phaser from 'phaser';
import { t } from '../i18n';
import { gameAudio } from './AudioManager';
import { createMedievalButton, drawParchmentPanel } from './MedievalUi';
import { UI_FONT } from './SwfAssetCatalog';
import { computePhysicalViewport } from './ViewportManager';

export type GoldRewardMode = 'daily' | 'grinding' | 'consolation';

export function showGoldRewardModal(
  scene: Phaser.Scene,
  amount: number,
  mode: GoldRewardMode,
  onClose?: () => void,
): void {
  const root = scene.add.container(0, 0).setDepth(930);
  const vp = computePhysicalViewport();

  const overlay = scene.add
    .rectangle(400, 300, vp.worldW + 24, vp.worldH + 24, 0x070505, 0.74)
    .setInteractive();
  const isGrind = mode === 'grinding';
  const borderColor = isGrind ? 0x6dc5ff : 0xe5b954;
  const panel = drawParchmentPanel(scene, 400, 300, 440, 260, 0x221914, borderColor, 0.98);

  const title = scene.add
    .text(400, 206, t(isGrind ? 'goldReward.grindingTitle' : 'goldReward.title'), {
      fontFamily: UI_FONT,
      fontSize: '22px',
      fontStyle: 'bold',
      color: isGrind ? '#8ee0ff' : '#ffe27a',
    })
    .setOrigin(0.5);

  const subKey =
    mode === 'grinding'
      ? 'goldReward.grindingSub'
      : mode === 'consolation'
        ? 'goldReward.consolationSub'
        : 'goldReward.dailySub';
  const sub = scene.add
    .text(400, 246, t(subKey), {
      fontFamily: UI_FONT,
      fontSize: '12px',
      color: '#e6d8c0',
      align: 'center',
      wordWrap: { width: 390 },
    })
    .setOrigin(0.5);

  const amtBox = drawParchmentPanel(scene, 400, 306, 260, 54, 0x16100d, borderColor, 0.96);
  const amtTxt = scene.add
    .text(400, 306, t('goldReward.amountFmt', { gold: amount }), {
      fontFamily: UI_FONT,
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#ffdf6b',
    })
    .setOrigin(0.5);

  const close = (): void => {
    gameAudio.playSfx(scene, 'SFX_CASH', 0.5);
    root.destroy(true);
    onClose?.();
  };

  const okBtn = createMedievalButton(scene, 400, 378, 160, 38, t('goldReward.ok'), close, {
    bg: 0x3b592c,
    hover: 0x4f783b,
    fontSize: '13px',
  });
  const xBtn = createMedievalButton(scene, 596, 194, 28, 26, '✕', close, {
    bg: 0x6b2c25,
    hover: 0x8f3a31,
    fontSize: '12px',
  });

  root.add([overlay, panel, title, sub, amtBox, amtTxt, okBtn.container, xBtn.container]);
}
