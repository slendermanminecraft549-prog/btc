import Phaser from 'phaser';
import {
  COMMANDER_RANKS_24,
  getCommanderRankById,
  getPvpRankTier,
} from '../../data/ranking.data';
import { t } from '../../i18n';
import type { ArmyPvpStats, CampaignSaveV2 } from '../../shared/types';
import { createMedievalButton, drawParchmentPanel } from '../MedievalUi';
import { UI_FONT } from '../SwfAssetCatalog';
import {
  createModalOverlay,
  createRankEmblemSprite,
  drawRankScoreMeter,
} from './RankEmblemView';

export function openRankMeterModal(
  scene: Phaser.Scene,
  save: CampaignSaveV2,
  stats: ArmyPvpStats,
  armyName: string,
): void {
  const overlay = createModalOverlay(scene, 810, 0.74);
  const box = drawParchmentPanel(scene, 400, 300, 680, 480, 0x201712, 0xd4aa59, 0.99);
  overlay.add(box);

  const curTier = getPvpRankTier(stats.rank);
  const lowTier = stats.rank > 1 ? getPvpRankTier(stats.rank - 1) : null;
  const highTier = stats.rank < 20 ? getPvpRankTier(stats.rank + 1) : null;

  overlay.add(
    scene.add
      .text(400, 84, `${t('ladder.title')} — ${armyName}`, {
        fontFamily: UI_FONT,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffe07d',
      })
      .setOrigin(0.5),
  );

  // Lower / Current / Upper Rank columns (authentic RankMeterScreen)
  if (lowTier) {
    overlay.add(createRankEmblemSprite(scene, 200, 148, 46, lowTier.rank));
    overlay.add(
      scene.add
        .text(200, 182, `${t('ladder.lower')}\n${t(lowTier.i18nKey)}`, {
          fontFamily: UI_FONT,
          fontSize: '10px',
          color: '#bfa98a',
          align: 'center',
        })
        .setOrigin(0.5, 0),
    );
  } else {
    overlay.add(
      scene.add
        .text(200, 152, t('ladder.minRank'), { fontFamily: UI_FONT, fontSize: '11px', color: '#7d6c58' })
        .setOrigin(0.5),
    );
  }

  const glow = scene.add.circle(400, 146, 38, 0xd4aa59, 0.18).setStrokeStyle(2, 0xffe07d, 0.9);
  overlay.add([glow, createRankEmblemSprite(scene, 400, 146, 64, curTier.rank)]);
  overlay.add(
    scene.add
      .text(400, 192, `${t(curTier.i18nKey)}  (${curTier.rank}/20)`, {
        fontFamily: UI_FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: curTier.colorHex,
      })
      .setOrigin(0.5),
  );

  if (highTier) {
    overlay.add(createRankEmblemSprite(scene, 600, 148, 46, highTier.rank));
    overlay.add(
      scene.add
        .text(600, 182, `${t('ladder.upper')}\n${t(highTier.i18nKey)}`, {
          fontFamily: UI_FONT,
          fontSize: '10px',
          color: '#bfa98a',
          align: 'center',
        })
        .setOrigin(0.5, 0),
    );
  } else {
    overlay.add(
      scene.add
        .text(600, 152, t('ladder.maxRank'), { fontFamily: UI_FONT, fontSize: '11px', color: '#ffe07d' })
        .setOrigin(0.5),
    );
  }

  overlay.add(
    scene.add
      .text(400, 226, t('pvp.record', { w: stats.wins, l: stats.losses, d: stats.draws }), {
        fontFamily: UI_FONT,
        fontSize: '11px',
        color: '#dfd2bc',
      })
      .setOrigin(0.5),
  );

  overlay.add(drawRankScoreMeter(scene, 400, 260, 440, 24, stats.rankCount, true));
  overlay.add(
    scene.add
      .text(400, 296, t('ladder.ruleHint'), {
        fontFamily: UI_FONT,
        fontSize: '10px',
        color: '#c7b8a1',
        align: 'center',
        wordWrap: { width: 610 },
      })
      .setOrigin(0.5),
  );

  // 24-Rank Commander Ladder Summary (ModelRankingEnum Serf -> Emperor)
  const cmdPanel = drawParchmentPanel(scene, 400, 392, 636, 134, 0x17110d, 0x7c6138, 0.95);
  overlay.add(cmdPanel);
  const cmdRank = getCommanderRankById(save.commanderRankId ?? 1);
  overlay.add(
    scene.add
      .text(400, 336, `${t('ladder.cmdSection')}  [${cmdRank.id}/24] ${t(cmdRank.key)}`, {
        fontFamily: UI_FONT,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffe07d',
      })
      .setOrigin(0.5),
  );

  // Render crisp 4x6 grid of all 24 ranks highlighting achieved vs locked
  const cols = 6;
  COMMANDER_RANKS_24.forEach((def, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const rx = 140 + col * 104;
    const ry = 362 + row * 22;
    const achieved = (save.commanderRankId ?? 1) >= def.id;
    const current = cmdRank.id === def.id;
    overlay.add(
      scene.add
        .text(rx, ry, `${def.id}.${t(def.key)}`, {
          fontFamily: UI_FONT,
          fontSize: '9px',
          fontStyle: current ? 'bold' : 'normal',
          color: current ? '#ffe07d' : achieved ? '#98e6a8' : '#7b6c5c',
        })
        .setOrigin(0.5),
    );
  });

  const closeBtn = createMedievalButton(
    scene,
    400,
    506,
    130,
    30,
    t('common.close'),
    () => overlay.destroy(true),
    { bg: 0x4f3620, hover: 0x704d2e, fontSize: '12px' },
  );
  overlay.add(closeBtn.container);
}
