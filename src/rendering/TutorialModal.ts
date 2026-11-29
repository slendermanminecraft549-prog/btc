import Phaser from 'phaser';
import { t } from '../i18n';
import type { TutorialId } from '../shared/types';
import type { CampaignManager } from '../simulation/economy/CampaignManager';
import { SaveManager } from '../simulation/economy/SaveManager';
import {
  hasTutorialBeenShown,
  markTutorialShown,
  TUTORIAL_META,
} from '../simulation/economy/TutorialManager';
import { createMedievalButton, drawParchmentPanel } from './MedievalUi';
import { UI_FONT } from './SwfAssetCatalog';
import { startGuidedTutorial } from './TutorialOverlay';
import { hasGuidedSteps } from './TutorialStepsData';
import { computePhysicalViewport } from './ViewportManager';

export function showTutorialIfNeeded(
  scene: Phaser.Scene,
  campaign: CampaignManager,
  id: TutorialId,
  onClose?: () => void,
): boolean {
  if (hasTutorialBeenShown(campaign.getSave(), id)) return false;
  if (hasGuidedSteps(id)) {
    startGuidedTutorial(scene, campaign, id, onClose);
    return true;
  }
  showTutorialModal(scene, campaign, id, onClose);
  return true;
}

export function showTutorialModal(
  scene: Phaser.Scene,
  campaign: CampaignManager,
  id: TutorialId,
  onClose?: () => void,
): void {
  const meta = TUTORIAL_META[id];
  const root = scene.add.container(0, 0).setDepth(920);
  let page = 0;

  const renderPage = (): void => {
    root.removeAll(true);
    const vp = computePhysicalViewport();
    const bg = scene.add
      .rectangle(400, 300, vp.worldW + 24, vp.worldH + 24, 0x070505, 0.76)
      .setInteractive();
    const panel = drawParchmentPanel(scene, 400, 300, 540, 320, 0x221914, 0xe0b458, 0.98);

    const badge = scene.add
      .text(400, 168, t('tuto.badge'), {
        fontFamily: UI_FONT,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#f5d27a',
      })
      .setOrigin(0.5);

    const title = scene.add
      .text(400, 198, t(meta.titleKey), {
        fontFamily: UI_FONT,
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#ffe89e',
        stroke: '#140d09',
        strokeThickness: 3,
        align: 'center',
        wordWrap: { width: 490 },
      })
      .setOrigin(0.5);

    const bodyBox = drawParchmentPanel(scene, 400, 294, 488, 128, 0x16100d, 0x8f7443, 0.95);
    const body = scene.add
      .text(400, 294, t(meta.bodyKeys[page] ?? meta.bodyKeys[0]), {
        fontFamily: UI_FONT,
        fontSize: '13px',
        lineSpacing: 5,
        color: '#f2e4cc',
        align: 'center',
        wordWrap: { width: 454 },
      })
      .setOrigin(0.5);

    root.add([bg, panel, badge, title, bodyBox, body]);

    const closeModal = (): void => {
      campaign.mutate((s) => markTutorialShown(s, id));
      SaveManager.save(campaign);
      root.destroy(true);
      onClose?.();
    };

    const closeX = createMedievalButton(scene, 646, 162, 28, 26, '✕', closeModal, {
      fontSize: '12px',
      bg: 0x6b2c25,
      hover: 0x8f3a31,
    });
    root.add(closeX.container);

    if (meta.pages > 1) {
      const prev = createMedievalButton(
        scene,
        214,
        406,
        52,
        32,
        '◀',
        () => {
          page = Math.max(0, page - 1);
          renderPage();
        },
        { fontSize: '13px', disabled: page <= 0 },
      );
      const pageTxt = scene.add
        .text(296, 406, t('tuto.pageFmt', { page: page + 1, total: meta.pages }), {
          fontFamily: UI_FONT,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#ffe082',
        })
        .setOrigin(0.5);
      const next = createMedievalButton(
        scene,
        378,
        406,
        52,
        32,
        '▶',
        () => {
          page = Math.min(meta.pages - 1, page + 1);
          renderPage();
        },
        { fontSize: '13px', disabled: page >= meta.pages - 1 },
      );
      root.add([prev.container, pageTxt, next.container]);
    }

    const okX = meta.pages > 1 ? 536 : 400;
    const okBtn = createMedievalButton(scene, okX, 406, 150, 36, t('tuto.ok'), closeModal, {
      bg: 0x3b592c,
      hover: 0x4f783b,
      fontSize: '13px',
    });
    root.add(okBtn.container);
  };

  renderPage();
}
