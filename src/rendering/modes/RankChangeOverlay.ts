import Phaser from 'phaser';
import { getPvpRankTier } from '../../data/ranking.data';
import { t } from '../../i18n';
import type { RankChangeSummary } from '../../shared/types';
import { gameAudio } from '../AudioManager';
import { createMedievalButton, drawParchmentPanel } from '../MedievalUi';
import { UI_FONT } from '../SwfAssetCatalog';
import { createModalOverlay, createRankEmblemSprite } from './RankEmblemView';

// Authentic SWF ChangeRankScreen animation: displays old emblem -> thunderstorm spark burst -> new emblem
export function openRankChangeOverlay(
  scene: Phaser.Scene,
  change: RankChangeSummary,
  unlockedFlagCount: number,
  onContinue: () => void,
): void {
  const overlay = createModalOverlay(scene, 860, 0.82);
  const box = drawParchmentPanel(scene, 400, 300, 440, 290, 0x211612, 0xf2bf57, 0.99);
  overlay.add(box);

  const oldTier = getPvpRankTier(change.previousRank);
  const newTier = getPvpRankTier(change.newRank);
  const heading = change.promoted ? t('rankChange.promoted') : t('rankChange.demoted');
  const headCol = change.promoted ? '#ffe07d' : '#ff8c7a';

  const title = scene.add
    .text(400, 192, heading, {
      fontFamily: UI_FONT,
      fontSize: '24px',
      fontStyle: 'bold',
      color: headCol,
      stroke: '#140c08',
      strokeThickness: 4,
    })
    .setOrigin(0.5);

  const sub = scene.add
    .text(400, 224, t('rankChange.sub', { oldRank: t(oldTier.i18nKey), newRank: t(newTier.i18nKey) }), {
      fontFamily: UI_FONT,
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#faefd8',
    })
    .setOrigin(0.5);

  const badgeHolder = scene.add.container(400, 296);
  const glowRing = scene.add.circle(0, 0, 46, change.promoted ? 0xffe07d : 0xd94848, 0.25);
  const oldSprite = createRankEmblemSprite(scene, 0, 0, 74, change.previousRank);
  const newSprite = createRankEmblemSprite(scene, 0, 0, 82, change.newRank).setScale(0.2).setAlpha(0);
  const flash = scene.add.circle(0, 0, 52, 0xffffff, 0);
  badgeHolder.add([glowRing, oldSprite, newSprite, flash]);

  overlay.add([title, sub, badgeHolder]);

  if (unlockedFlagCount > 0) {
    overlay.add(
      scene.add
        .text(400, 360, t('rankChange.unlockFlags', { count: unlockedFlagCount }), {
          fontFamily: UI_FONT,
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#9cf0a8',
        })
        .setOrigin(0.5),
    );
  }

  const contBtn = createMedievalButton(
    scene,
    400,
    404,
    150,
    34,
    t('common.confirm'),
    () => {
      overlay.destroy(true);
      onContinue();
    },
    { bg: 0x326e38, hover: 0x45944d, fontSize: '13px' },
  );
  overlay.add(contBtn.container);

  gameAudio.playSfx(scene, 'SFX_THUNDERSTORMSTAFF', 0.65);

  scene.tweens.add({
    targets: oldSprite,
    scale: 1.28,
    alpha: 0,
    delay: 320,
    duration: 280,
    ease: 'Cubic.In',
  });
  scene.tweens.add({
    targets: flash,
    alpha: { from: 0, to: 0.85 },
    delay: 520,
    duration: 160,
    yoyo: true,
  });
  scene.tweens.add({
    targets: newSprite,
    scale: { from: 0.2, to: 1.08 },
    alpha: { from: 0, to: 1 },
    delay: 580,
    duration: 360,
    ease: 'Back.Out',
  });
}
