import Phaser from 'phaser';
import { getPvpRankTier } from '../../data/ranking.data';
import { t } from '../../i18n';
import type { ArenaBattleKind, OpponentArmySpec } from '../../shared/types';
import { computePresetTotalPoints } from '../../simulation/economy/ArmyStringCodec';
import type { CampaignManager } from '../../simulation/economy/CampaignManager';
import { pickPvpOpponent } from '../../simulation/economy/OpponentGenerator';
import {
  getArmyPvpStats,
  resetArmyPvpStats,
  toggleArmyActivated,
} from '../../simulation/economy/RankSystem';
import { SaveManager } from '../../simulation/economy/SaveManager';
import { getArmyMaxPoints, isArmySlotUnlocked } from '../../simulation/economy/SquadGridPlacer';
import { createMedievalButton, drawParchmentPanel } from '../MedievalUi';
import { UI_FONT } from '../SwfAssetCatalog';
import {
  createModalOverlay,
  createRankEmblemSprite,
  drawRankScoreMeter,
} from './RankEmblemView';
import { openRankMeterModal } from './RankMeterModal';

function confirmResetArmyRank(scene: Phaser.Scene, onConfirm: () => void): void {
  const overlay = createModalOverlay(scene, 825, 0.72);
  const box = drawParchmentPanel(scene, 400, 300, 400, 175, 0x211813, 0xd4aa59, 0.99);
  overlay.add([
    box,
    scene.add.text(400, 242, t('pvp.resetConfirmTitle'), {
      fontFamily: UI_FONT, fontSize: '14px', fontStyle: 'bold', color: '#ffe07d',
    }).setOrigin(0.5),
    scene.add.text(400, 286, t('pvp.resetConfirmBody'), {
      fontFamily: UI_FONT, fontSize: '11px', color: '#e6d8c3', align: 'center', wordWrap: { width: 350 },
    }).setOrigin(0.5),
    createMedievalButton(scene, 326, 344, 120, 32, t('common.confirm'), () => {
      overlay.destroy(true);
      onConfirm();
    }, { bg: 0x7d2924, hover: 0xa1352e, fontSize: '11px' }).container,
    createMedievalButton(scene, 474, 344, 120, 32, t('common.cancel'), () => overlay.destroy(true), {
      bg: 0x3b2c20, fontSize: '11px',
    }).container,
  ]);
}

export function renderClassicPvpPanel(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  campaign: CampaignManager,
  mode: 'classic500' | 'classic1000',
  selectedArmyIdx: number,
  callbacks: {
    onSelectArmy: (idx: number) => void;
    onBack: () => void;
    onRefresh: () => void;
    onMatchFound: (kind: ArenaBattleKind, armyIdx: number, opp: OpponentArmySpec) => void;
  },
): void {
  const cx = 267;
  const save = campaign.getSave();
  const armyIdx = mode === 'classic500' ? 4 : Math.max(0, Math.min(3, selectedArmyIdx));
  const cap: 500 | 1000 = mode === 'classic500' ? 500 : 1000;
  const kind: ArenaBattleKind = mode === 'classic500' ? 'pvp500' : 'pvp1000';
  const preset = save.armies?.[armyIdx];
  const stats = getArmyPvpStats(save, armyIdx);
  const tier = getPvpRankTier(stats.rank);
  const pts = preset ? computePresetTotalPoints(preset, preset.units ?? save.units) : 0;
  const unitCount = preset ? preset.squads.reduce((s, sq) => s + sq.length, 0) : 0;

  container.add(drawParchmentPanel(scene, cx, 326, 502, 506, 0x1d1511, 0xc49c54, 0.94));
  container.add([
    createMedievalButton(scene, 78, 94, 92, 26, t('arena.backMenu'), callbacks.onBack, {
      bg: 0x423020, fontSize: '10px',
    }).container,
    scene.add.text(294, 94, t(mode === 'classic500' ? 'pvp.title500' : 'pvp.title1000'), {
      fontFamily: UI_FONT, fontSize: '13.5px', fontStyle: 'bold', color: '#ffe07d',
    }).setOrigin(0.5),
  ]);

  if (mode === 'classic1000') {
    for (let i = 0; i < 4; i += 1) {
      const unlocked = isArmySlotUnlocked(save, i);
      const aStats = getArmyPvpStats(save, i);
      const b = createMedievalButton(
        scene,
        96 + i * 114,
        136,
        106,
        28,
        unlocked ? `${t('pvp.armyTab', { idx: i + 1 })} (R${aStats.rank})` : `${t('pvp.armyTab', { idx: i + 1 })}`,
        () => callbacks.onSelectArmy(i),
        { fontSize: '10px', disabled: !unlocked },
      );
      b.setActive(unlocked && i === armyIdx);
      container.add(b.container);
    }
  } else {
    container.add(
      drawParchmentPanel(scene, cx, 136, 360, 28, 0x261d17, 0x89a8db, 0.9),
    );
    container.add(
      scene.add.text(cx, 136, `${preset?.name ?? 'Army 5'}  (500p)`, {
        fontFamily: UI_FONT, fontSize: '11px', fontStyle: 'bold', color: '#b4d0ff',
      }).setOrigin(0.5),
    );
  }

  // ArmyStatsView Card
  container.add(drawParchmentPanel(scene, cx, 304, 468, 272, 0x15100c, 0x85663b, 0.95));
  container.add([
    createRankEmblemSprite(scene, cx, 224, 64, stats.rank),
    scene.add.text(cx, 268, `${t(tier.i18nKey)}  (${stats.rank}/20)`, {
      fontFamily: UI_FONT, fontSize: '14px', fontStyle: 'bold', color: tier.colorHex,
    }).setOrigin(0.5),
    scene.add.text(cx, 290, t('pvp.armyStats', {
      name: preset?.name ?? `Army ${armyIdx + 1}`,
      count: unitCount,
      pts,
      cap: getArmyMaxPoints(armyIdx),
    }), {
      fontFamily: UI_FONT, fontSize: '11px', color: '#faefd8',
    }).setOrigin(0.5),
    scene.add.text(cx, 310, t('pvp.record', { w: stats.wins, l: stats.losses, d: stats.draws }), {
      fontFamily: UI_FONT, fontSize: '11px', color: '#d4c3a9',
    }).setOrigin(0.5),
    scene.add.text(cx, 333, t('pvp.meterLabel', { val: stats.rankCount >= 0 ? `+${stats.rankCount}` : `${stats.rankCount}` }), {
      fontFamily: UI_FONT, fontSize: '10px', color: '#ffe07d',
    }).setOrigin(0.5),
    drawRankScoreMeter(scene, cx, 360, 390, 22, stats.rankCount, true),
  ]);

  // Stats actions row (Activate, Show Ladder, Reset Rank, Edit Formation)
  container.add([
    createMedievalButton(scene, 146, 412, 198, 28, stats.activated ? t('pvp.activated') : t('pvp.deactivated'), () => {
      campaign.mutate((s) => toggleArmyActivated(s, armyIdx));
      SaveManager.save(campaign);
      callbacks.onRefresh();
    }, {
      bg: stats.activated ? 0x2c5933 : 0x452d26,
      hover: stats.activated ? 0x3b7844 : 0x634036,
      fontSize: '10px',
    }).container,
    createMedievalButton(scene, 326, 412, 114, 28, t('pvp.showLadder'), () => {
      openRankMeterModal(scene, campaign.getSave(), stats, preset?.name ?? `Army ${armyIdx + 1}`);
    }, { fontSize: '10px' }).container,
    createMedievalButton(scene, 444, 412, 92, 28, t('pvp.resetRank'), () => {
      confirmResetArmyRank(scene, () => {
        campaign.mutate((s) => resetArmyPvpStats(s, armyIdx));
        SaveManager.save(campaign);
        callbacks.onRefresh();
      });
    }, { bg: 0x5c2622, hover: 0x7d3530, fontSize: '9.5px' }).container,
  ]);

  const canFight = unitCount > 0 && stats.activated;
  const warnMsg = unitCount === 0 ? t('pvp.emptyWarning') : !stats.activated ? t('pvp.notActiveWarning') : '';
  if (warnMsg) {
    container.add(
      scene.add.text(cx, 474, warnMsg, {
        fontFamily: UI_FONT, fontSize: '10.5px', color: '#ff9c8a', align: 'center', wordWrap: { width: 450 },
      }).setOrigin(0.5),
    );
  }

  container.add([
    createMedievalButton(scene, 126, 534, 150, 38, t('pvp.editArmy'), () => {
      campaign.selectArmyPreset(armyIdx);
      SaveManager.save(campaign);
      scene.scene.start('ArmyFormationScene');
    }, { bg: 0x3b2c20, fontSize: '11px' }).container,
    createMedievalButton(scene, 344, 534, 260, 42, t('pvp.findMatch'), () => {
      if (!canFight) return;
      const opp = pickPvpOpponent(stats.rank, cap);
      callbacks.onMatchFound(kind, armyIdx, opp);
    }, {
      bg: 0x326e38, hover: 0x45944d, fontSize: '13px', disabled: !canFight,
    }).container,
  ]);
}
