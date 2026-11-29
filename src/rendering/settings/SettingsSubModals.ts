import Phaser from 'phaser';
import { getDamageTypeName, t } from '../../i18n';
import { ALL_DAMAGE_TYPES } from '../../shared/types';
import type { CampaignManager } from '../../simulation/economy/CampaignManager';
import { SaveManager } from '../../simulation/economy/SaveManager';
import { resetAllTutorials } from '../../simulation/economy/TutorialManager';
import { createMedievalButton, drawParchmentPanel } from '../MedievalUi';
import { UI_FONT } from '../SwfAssetCatalog';
import { elementIconKey } from '../SwfStageIcons';
import { computePhysicalViewport } from '../ViewportManager';

export function openCodexModal(scene: Phaser.Scene, baseDepth = 920): Phaser.GameObjects.Container {
  const vp = computePhysicalViewport();
  const root = scene.add.container(0, 0).setDepth(baseDepth);
  const dim = scene.add
    .rectangle(400, 300, vp.worldW + 40, vp.worldH + 40, 0x070506, 0.78)
    .setInteractive();
  const panel = drawParchmentPanel(scene, 400, 300, 620, 440, 0x1e1612, 0xe0b65c, 0.99);
  panel.setStrokeStyle(3, 0xe0b65c, 1);

  const title = scene.add
    .text(400, 108, t('codex.title'), {
      fontFamily: UI_FONT,
      fontSize: '20px',
      fontStyle: 'bold',
      color: '#ffe07d',
    })
    .setOrigin(0.5);

  const intro = scene.add
    .text(400, 144, t('codex.intro'), {
      fontFamily: UI_FONT,
      fontSize: '11.5px',
      color: '#eadbc2',
      align: 'center',
      wordWrap: { width: 560 },
    })
    .setOrigin(0.5);

  const elemHdr = scene.add.text(118, 178, t('codex.elementsHdr'), {
    fontFamily: UI_FONT,
    fontSize: '12px',
    fontStyle: 'bold',
    color: '#ffe082',
  });
  root.add([dim, panel, title, intro, elemHdr]);

  ALL_DAMAGE_TYPES.forEach((dt, idx) => {
    const col = idx < 5 ? 0 : 1;
    const row = idx % 5;
    const ex = col === 0 ? 136 : 416;
    const ey = 208 + row * 24;
    const ik = elementIconKey(dt);
    if (scene.textures.exists(ik)) {
      root.add(scene.add.image(ex, ey, ik).setDisplaySize(16, 16));
    }
    const label = scene.add
      .text(ex + 16, ey, getDamageTypeName(dt), {
        fontFamily: UI_FONT,
        fontSize: '11px',
        color: '#f5e6cf',
      })
      .setOrigin(0, 0.5);
    root.add(label);
  });

  const rulesHdr = scene.add.text(118, 332, t('codex.rulesHdr'), {
    fontFamily: UI_FONT,
    fontSize: '12px',
    fontStyle: 'bold',
    color: '#ffe082',
  });
  const rulesBody = scene.add.text(118, 354, t('codex.rulesBody'), {
    fontFamily: UI_FONT,
    fontSize: '11px',
    color: '#dfd0b8',
    lineSpacing: 5,
    wordWrap: { width: 564 },
  });

  const resetTutoBtn = createMedievalButton(
    scene,
    272,
    488,
    210,
    34,
    t('tuto.replayBtn'),
    () => {
      const campaign = scene.registry.get('campaign') as CampaignManager | undefined;
      if (campaign) {
        campaign.mutate((s) => resetAllTutorials(s));
        SaveManager.save(campaign);
      }
      resetTutoBtn.label.setText(t('tuto.replayDone'));
    },
    { bg: 0x304a66, hover: 0x3e6287, fontSize: '11px' },
  );

  const closeBtn = createMedievalButton(
    scene,
    528,
    488,
    140,
    34,
    t('common.close'),
    () => root.destroy(true),
    { bg: 0x5c2822, hover: 0x7d362e, fontSize: '12px' },
  );
  root.add([rulesHdr, rulesBody, resetTutoBtn.container, closeBtn.container]);
  return root;
}

export function openCreditsModal(scene: Phaser.Scene, baseDepth = 920): Phaser.GameObjects.Container {
  const vp = computePhysicalViewport();
  const root = scene.add.container(0, 0).setDepth(baseDepth);
  const dim = scene.add
    .rectangle(400, 300, vp.worldW + 40, vp.worldH + 40, 0x070506, 0.78)
    .setInteractive();
  const panel = drawParchmentPanel(scene, 400, 300, 500, 420, 0x1e1612, 0xe0b65c, 0.99);
  panel.setStrokeStyle(3, 0xe0b65c, 1);

  const title = scene.add
    .text(400, 118, t('credits.title'), {
      fontFamily: UI_FONT,
      fontSize: '22px',
      fontStyle: 'bold',
      color: '#ffe07d',
    })
    .setOrigin(0.5);

  const body = scene.add
    .text(400, 294, t('credits.body'), {
      fontFamily: UI_FONT,
      fontSize: '11.5px',
      color: '#f2e4cc',
      align: 'center',
      lineSpacing: 5,
      wordWrap: { width: 440 },
    })
    .setOrigin(0.5);

  const closeBtn = createMedievalButton(
    scene,
    400,
    476,
    136,
    34,
    t('common.close'),
    () => root.destroy(true),
    { bg: 0x5c2822, hover: 0x7d362e, fontSize: '12px' },
  );

  root.add([dim, panel, title, body, closeBtn.container]);
  return root;
}

export function openDeleteConfirmModal(
  scene: Phaser.Scene,
  onConfirm: () => void,
  baseDepth = 940,
): Phaser.GameObjects.Container {
  const vp = computePhysicalViewport();
  const root = scene.add.container(0, 0).setDepth(baseDepth);
  const dim = scene.add
    .rectangle(400, 300, vp.worldW + 40, vp.worldH + 40, 0x070506, 0.82)
    .setInteractive();
  const panel = drawParchmentPanel(scene, 400, 300, 430, 210, 0x261515, 0xe6655a, 0.99);
  panel.setStrokeStyle(3, 0xe6655a, 1);

  const title = scene.add
    .text(400, 228, t('confirm.deleteTitle'), {
      fontFamily: UI_FONT,
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#ffae9e',
    })
    .setOrigin(0.5);

  const body = scene.add
    .text(400, 282, t('confirm.deleteBody'), {
      fontFamily: UI_FONT,
      fontSize: '11.5px',
      color: '#f0dfd0',
      align: 'center',
      wordWrap: { width: 380 },
      lineSpacing: 4,
    })
    .setOrigin(0.5);

  const cancelBtn = createMedievalButton(
    scene,
    324,
    364,
    128,
    34,
    t('common.cancel'),
    () => root.destroy(true),
    { fontSize: '11px' },
  );
  const yesBtn = createMedievalButton(
    scene,
    476,
    364,
    138,
    34,
    t('confirm.deleteYes'),
    () => {
      root.destroy(true);
      onConfirm();
    },
    { bg: 0x82241f, hover: 0xad312a, fontSize: '11px' },
  );

  root.add([dim, panel, title, body, cancelBtn.container, yesBtn.container]);
  return root;
}
