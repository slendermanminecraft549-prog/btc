import Phaser from 'phaser';
import { getPvpRankTier } from '../../data/ranking.data';
import { t } from '../../i18n';
import type { ArenaBattleKind, CampaignSaveV2, OpponentArmySpec } from '../../shared/types';
import { computeFriendBattleGold } from '../../simulation/economy/FriendManager';
import { computePresetTotalPoints } from '../../simulation/economy/ArmyStringCodec';
import { computeRankedMatchGoldReward, getArmyPvpStats } from '../../simulation/economy/RankSystem';
import { getArmyMaxPoints } from '../../simulation/economy/SquadGridPlacer';
import { computeTournamentStageGold } from '../../simulation/economy/TournamentManager';
import { createFlagBadge } from '../FlagRenderer';
import { createMedievalButton, drawParchmentPanel } from '../MedievalUi';
import { UI_FONT } from '../SwfAssetCatalog';
import {
  createModalOverlay,
  createRankEmblemSprite,
  drawRankScoreMeter,
} from './RankEmblemView';

export function openRankedMatchModal(
  scene: Phaser.Scene,
  params: {
    save: CampaignSaveV2;
    kind: ArenaBattleKind;
    playerArmyIndex: number;
    opponent: OpponentArmySpec;
    tournamentStage?: number;
    towerFloor?: number;
    searchDelayMs?: number;
    onFight: () => void;
  },
): void {
  const { save, kind, playerArmyIndex, opponent, tournamentStage, towerFloor, onFight } = params;
  const overlay = createModalOverlay(scene, 820, 0.78);
  const playerTier = getPvpRankTier(getArmyPvpStats(save, playerArmyIndex).rank);
  const delayMs = params.searchDelayMs ?? 0;

  if (delayMs > 0) {
    let timer: Phaser.Time.TimerEvent | null = null;
    const searchBox = drawParchmentPanel(scene, 400, 300, 380, 140, 0x201712, 0xd4aa59, 0.99);
    const searchTxt = scene.add
      .text(400, 278, t('pvp.searching', { rank: t(playerTier.i18nKey) }), {
        fontFamily: UI_FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffe07d',
        align: 'center',
      })
      .setOrigin(0.5);
    const cancelSearch = createMedievalButton(
      scene,
      400,
      332,
      110,
      28,
      t('common.cancel'),
      () => {
        timer?.remove(false);
        overlay.destroy(true);
      },
      { bg: 0x5c2622, hover: 0x7d3530, fontSize: '11px' },
    );
    overlay.add([searchBox, searchTxt, cancelSearch.container]);
    timer = scene.time.delayedCall(delayMs, () => {
      if (!overlay.active) return;
      overlay.removeAll(true);
      renderMatchCard();
    });
  } else {
    renderMatchCard();
  }

  function renderMatchCard(): void {
    const box = drawParchmentPanel(scene, 400, 300, 660, 380, 0x211813, 0xd4aa59, 0.99);
    overlay.add(box);

    const headerKey =
      kind === 'tournament'
        ? t('match.tourTitle', { stage: tournamentStage ?? 1 })
        : kind === 'tower'
          ? t('match.towerTitle', { floor: towerFloor ?? 1 })
          : kind === 'friend'
            ? t('match.friendTitle')
            : kind === 'string'
              ? t('match.stringTitle')
              : t('match.title');

    overlay.add(
      scene.add
        .text(400, 134, headerKey, {
          fontFamily: UI_FONT,
          fontSize: '17px',
          fontStyle: 'bold',
          color: '#ffe07d',
        })
        .setOrigin(0.5),
    );

    // Player side (left)
    const pPreset = save.armies?.[playerArmyIndex];
    const pPts = pPreset ? computePresetTotalPoints(pPreset, pPreset.units ?? save.units) : 0;
    const pCount = pPreset ? pPreset.squads.reduce((s, sq) => s + sq.length, 0) : 0;
    const pStats = getArmyPvpStats(save, playerArmyIndex);
    const pTier = getPvpRankTier(pStats.rank);

    overlay.add(drawParchmentPanel(scene, 232, 268, 252, 210, 0x17110d, 0x4f7c54, 0.92));
    overlay.add(createFlagBadge(scene, 175, 224, 58, save.flag));
    overlay.add(createRankEmblemSprite(scene, 286, 224, 48, pStats.rank));
    overlay.add([
      scene.add.text(232, 268, `${save.playerName ?? 'Commander'}\n${pPreset?.name ?? 'Army'}`, {
        fontFamily: UI_FONT, fontSize: '12px', fontStyle: 'bold', color: '#9cf0a8', align: 'center',
      }).setOrigin(0.5),
      scene.add.text(232, 296, t(pTier.i18nKey), { fontFamily: UI_FONT, fontSize: '11px', color: pTier.colorHex }).setOrigin(0.5),
      scene.add.text(232, 315, `${t('match.ptsUnits', { pts: pPts, count: pCount })} (/${getArmyMaxPoints(playerArmyIndex)})`, {
        fontFamily: UI_FONT, fontSize: '10px', color: '#dfd2bc',
      }).setOrigin(0.5),
      drawRankScoreMeter(scene, 232, 344, 206, 16, pStats.rankCount, false),
    ]);

    overlay.add(
      scene.add.text(400, 268, 'VS', {
        fontFamily: UI_FONT, fontSize: '26px', fontStyle: 'bold', color: '#f2bf57',
      }).setOrigin(0.5),
    );

    // Opponent side (right)
    const eTier = getPvpRankTier(opponent.rank);
    const eCount = opponent.preset.squads.reduce((s, sq) => s + sq.length, 0);
    overlay.add(drawParchmentPanel(scene, 568, 268, 252, 210, 0x17110d, 0x8f4338, 0.92));
    overlay.add(createFlagBadge(scene, 511, 224, 58, opponent.flag));
    overlay.add(createRankEmblemSprite(scene, 622, 224, 48, opponent.rank));
    overlay.add([
      scene.add.text(568, 268, `${opponent.ownerName}\n${opponent.name}`, {
        fontFamily: UI_FONT, fontSize: '12px', fontStyle: 'bold', color: '#ffb3a7', align: 'center',
      }).setOrigin(0.5),
      scene.add.text(568, 296, t(eTier.i18nKey), { fontFamily: UI_FONT, fontSize: '11px', color: eTier.colorHex }).setOrigin(0.5),
      scene.add.text(568, 315, t('match.ptsUnits', { pts: opponent.totalPoints, count: eCount }), {
        fontFamily: UI_FONT, fontSize: '10px', color: '#dfd2bc',
      }).setOrigin(0.5),
      drawRankScoreMeter(scene, 568, 344, 206, 16, opponent.rankCount, false),
    ]);

    const towerPts = Math.max(1, Math.round(opponent.totalPoints || opponent.pointCap || 100));
    const isTowerReplay = kind === 'tower' && (towerFloor ?? 1) <= (save.towerHighestFloor ?? 0);
    const stakesStr =
      kind === 'tournament'
        ? t('match.stakeTour', {
            stage: tournamentStage ?? 1,
            gold: computeTournamentStageGold(save.tournament?.silverSkulls ?? 0, save.tournament?.goldSkulls ?? 0),
          })
        : kind === 'tower'
          ? isTowerReplay
            ? t('match.stakeTowerReplay')
            : t('match.stakeTower', { gold: towerPts.toLocaleString(), packVal: (towerPts * 10).toLocaleString() })
          : kind === 'friend' || kind === 'string'
            ? t('match.stakeCasual', { win: computeFriendBattleGold('victory'), lose: computeFriendBattleGold('defeat') })
            : t('match.stakePvp', {
                win: computeRankedMatchGoldReward(pStats.rank, 'victory'),
                lose: computeRankedMatchGoldReward(pStats.rank, 'defeat'),
              });

    overlay.add(
      scene.add.text(400, 398, stakesStr, { fontFamily: UI_FONT, fontSize: '11px', color: '#ffe082' }).setOrigin(0.5),
    );

    const fightBtn = createMedievalButton(
      scene,
      320,
      446,
      166,
      36,
      t('match.fightNow'),
      () => {
        overlay.destroy(true);
        onFight();
      },
      { bg: 0x326e38, hover: 0x45944d, fontSize: '13px' },
    );
    const cancelBtn = createMedievalButton(
      scene,
      490,
      446,
      120,
      34,
      t('match.cancel'),
      () => overlay.destroy(true),
      { bg: 0x5c2622, hover: 0x7d3530, fontSize: '12px' },
    );
    overlay.add([fightBtn.container, cancelBtn.container]);
  }
}
