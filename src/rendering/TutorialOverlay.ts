import Phaser from 'phaser';
import { t } from '../i18n';
import type { TutorialId } from '../shared/types';
import type { CampaignManager } from '../simulation/economy/CampaignManager';
import { SaveManager } from '../simulation/economy/SaveManager';
import {
  advanceActiveTutorial,
  clearActiveTutorial,
  getActiveTutorial,
  markTutorialShown,
  setActiveTutorialStep,
  startActiveTutorial,
} from '../simulation/economy/TutorialManager';
import { createMedievalButton, drawParchmentPanel } from './MedievalUi';
import { UI_FONT } from './SwfAssetCatalog';
import { GUIDED_TUTORIAL_STEPS, type TutorialArrowDir } from './TutorialStepsData';

const OVERLAY_KEY = '__guidedTutorialOverlay';

interface OverlayHandle {
  container: Phaser.GameObjects.Container;
  destroy: () => void;
}

function createBouncingArrow(
  scene: Phaser.Scene,
  x: number,
  y: number,
  dir: TutorialArrowDir,
): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  g.fillStyle(0xffd24c, 1);
  g.lineStyle(2.5, 0x2a1407, 1);
  // Base shape points UP (0, -16), then rotated by dir
  g.beginPath();
  g.moveTo(0, -16);
  g.lineTo(12, 0);
  g.lineTo(5, 0);
  g.lineTo(5, 16);
  g.lineTo(-5, 16);
  g.lineTo(-5, 0);
  g.lineTo(-12, 0);
  g.closePath();
  g.fillPath();
  g.strokePath();

  const angleMap: Record<TutorialArrowDir, number> = { up: 0, right: 90, down: 180, left: -90 };
  g.setAngle(angleMap[dir]);
  c.add(g);

  const dx = dir === 'left' ? 7 : dir === 'right' ? -7 : 0;
  const dy = dir === 'up' ? 7 : dir === 'down' ? -7 : 0;
  scene.tweens.add({
    targets: c,
    x: x + dx,
    y: y + dy,
    duration: 420,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });
  return c;
}

export function destroyActiveTutorialOverlay(scene: Phaser.Scene): void {
  const handle = (scene as unknown as Record<string, OverlayHandle | undefined>)[OVERLAY_KEY];
  if (handle) {
    handle.destroy();
    delete (scene as unknown as Record<string, OverlayHandle | undefined>)[OVERLAY_KEY];
  }
}

export function renderGuidedTutorialStep(
  scene: Phaser.Scene,
  campaign: CampaignManager,
  id: TutorialId,
  step: number,
  onFinished?: () => void,
): void {
  destroyActiveTutorialOverlay(scene);
  const steps = GUIDED_TUTORIAL_STEPS[id];
  if (!steps || step >= steps.length) {
    clearActiveTutorial();
    campaign.mutate((s) => markTutorialShown(s, id));
    SaveManager.save(campaign);
    onFinished?.();
    return;
  }

  const def = steps[step];
  if (def.scene !== scene.scene.key) return;

  const root = scene.add.container(0, 0).setDepth(920);
  const boxW = 368;
  const boxH = 164;
  const bx = Phaser.Math.Clamp(def.boxX, boxW / 2 + 12, 800 - boxW / 2 - 12);
  const by = Phaser.Math.Clamp(def.boxY, boxH / 2 + 64, 600 - boxH / 2 - 12);

  // Non-blocking box: only the panel itself intercepts clicks so target buttons stay clickable
  const panel = drawParchmentPanel(scene, bx, by, boxW, boxH, 0x201712, 0xe0b458, 0.96);
  const hitBox = scene.add.rectangle(bx, by, boxW, boxH, 0x000000, 0.001).setInteractive();

  const header = scene.add
    .text(bx - boxW / 2 + 16, by - boxH / 2 + 16, t('tuto.badge'), {
      fontFamily: UI_FONT,
      fontSize: '10.5px',
      fontStyle: 'bold',
      color: '#f5d27a',
    })
    .setOrigin(0, 0.5);

  const stepBadge = scene.add
    .text(bx + boxW / 2 - 48, by - boxH / 2 + 16, t('tuto.stepFmt', { step: step + 1, total: steps.length }), {
      fontFamily: UI_FONT,
      fontSize: '10px',
      fontStyle: 'bold',
      color: '#cbb894',
    })
    .setOrigin(1, 0.5);

  const body = scene.add
    .text(bx, by - 4, t(def.bodyKey), {
      fontFamily: UI_FONT,
      fontSize: '12px',
      lineSpacing: 4,
      color: '#f4e6ce',
      align: 'center',
      wordWrap: { width: boxW - 36 },
    })
    .setOrigin(0.5);

  root.add([hitBox, panel, header, stepBadge, body]);

  const finishAll = (): void => {
    destroyActiveTutorialOverlay(scene);
    clearActiveTutorial();
    campaign.mutate((s) => markTutorialShown(s, id));
    SaveManager.save(campaign);
    onFinished?.();
  };

  const skipBtn = createMedievalButton(scene, bx + boxW / 2 - 22, by - boxH / 2 + 18, 24, 22, '✕', finishAll, {
    fontSize: '11px',
    bg: 0x6b2c25,
    hover: 0x8f3a31,
  });
  root.add(skipBtn.container);

  if (def.waitForAction) {
    const hint = scene.add
      .text(bx, by + boxH / 2 - 20, t('tuto.clickHint'), {
        fontFamily: UI_FONT,
        fontSize: '10.5px',
        fontStyle: 'bold',
        color: '#ffe082',
      })
      .setOrigin(0.5);
    root.add(hint);
  } else {
    const isLast = step + 1 >= steps.length;
    const nextBtn = createMedievalButton(
      scene,
      bx,
      by + boxH / 2 - 22,
      142,
      28,
      isLast ? t('tuto.ok') : t('tuto.next'),
      () => {
        const next = advanceActiveTutorial();
        if (!next) {
          finishAll();
        } else {
          renderGuidedTutorialStep(scene, campaign, next.id, next.step, onFinished);
        }
      },
      { bg: 0x3b592c, hover: 0x4f783b, fontSize: '11.5px' },
    );
    root.add(nextBtn.container);
  }

  for (const arr of def.arrows) {
    root.add(createBouncingArrow(scene, arr.x, arr.y, arr.dir));
  }

  const handle: OverlayHandle = {
    container: root,
    destroy: () => {
      if (root.scene) root.destroy(true);
    },
  };
  (scene as unknown as Record<string, OverlayHandle | undefined>)[OVERLAY_KEY] = handle;
  scene.events.once('shutdown', () => destroyActiveTutorialOverlay(scene));
}

export function resumeGuidedTutorialInScene(
  scene: Phaser.Scene,
  campaign: CampaignManager,
  onFinished?: () => void,
): boolean {
  const active = getActiveTutorial();
  if (!active) return false;
  const steps = GUIDED_TUTORIAL_STEPS[active.id];
  if (!steps) return false;

  const sceneKey = scene.scene.key;
  const cur = steps[active.step];
  if (cur && cur.scene === sceneKey) {
    renderGuidedTutorialStep(scene, campaign, active.id, active.step, onFinished);
    return true;
  }
  // If current step was waiting for navigation to this scene, advance to the matching step
  const next = steps[active.step + 1];
  if (next && next.scene === sceneKey) {
    setActiveTutorialStep(active.step + 1);
    renderGuidedTutorialStep(scene, campaign, active.id, active.step + 1, onFinished);
    return true;
  }
  return false;
}

export function startGuidedTutorial(
  scene: Phaser.Scene,
  campaign: CampaignManager,
  id: TutorialId,
  onFinished?: () => void,
): void {
  const st = startActiveTutorial(id, 0);
  renderGuidedTutorialStep(scene, campaign, st.id, st.step, onFinished);
}
