import Phaser from 'phaser';
import { getCommanderRankById, getPvpRankTier } from '../../data/ranking.data';
import { type SurvivalModeKind, buildSurvivalStageMeta } from '../../data/survival.data';
import { t } from '../../i18n';
import type {
  ActStageDef,
  ArenaBattleConfig,
  ArenaBattleOutcomeResult,
  RoundSnapshot,
} from '../../shared/types';
import { RoundSimulation } from '../../simulation/RoundSimulation';
import { SurvivalSimulation } from '../../simulation/SurvivalSimulation';
import { applyArenaBattleOutcome } from '../../simulation/economy/ArenaManager';
import type { CampaignManager } from '../../simulation/economy/CampaignManager';
import { SaveManager } from '../../simulation/economy/SaveManager';
import { buildSurvivalCoopDeployPlan } from '../../simulation/squads/SurvivalCoopHelper';
import { createMedievalButton, drawParchmentPanel } from '../MedievalUi';
import { renderBoosterRewardModal, type BoosterModalState } from '../BoosterRewardModal';
import { UI_FONT } from '../SwfAssetCatalog';
import { computePhysicalViewport } from '../ViewportManager';
import { openRankChangeOverlay } from './RankChangeOverlay';

export function buildArenaStageMeta(config: ArenaBattleConfig): ActStageDef {
  const base = buildSurvivalStageMeta(config.survivalMode ?? 'standard20', config.theme ?? 'valley', 1);
  if (config.kind === 'coop_survival') {
    return { ...base, name: t('coop.title') };
  }
  const opp = config.opponent;
  return {
    ...base,
    code:
      config.kind === 'tournament'
        ? `T${config.tournamentStage ?? 1}`
        : config.kind === 'tower'
          ? `F${config.towerFloor ?? 1}`
          : 'PVP',
    name: opp ? `${opp.ownerName} — ${opp.name}` : t('title.arena'),
  };
}

export function buildArenaBattleSimulation(
  save: ReturnType<CampaignManager['getSave']>,
  config: ArenaBattleConfig,
  survivalMode: SurvivalModeKind,
): RoundSimulation | SurvivalSimulation {
  if (config.kind === 'coop_survival' && config.opponent) {
    const coopPlan = buildSurvivalCoopDeployPlan(save, config.opponent, config.coopRow ?? 'front');
    return new SurvivalSimulation(save, survivalMode, Math.random, coopPlan);
  }
  return new RoundSimulation(save, {
    opponent: config.opponent!,
    playerArmyIndex: config.playerArmyIndex,
  });
}

export function showWaveBannerOverlay(scene: Phaser.Scene, wave: number): void {
  const box = drawParchmentPanel(scene, 400, 178, 280, 56, 0x211415, 0xf2bf57, 0.94).setDepth(750);
  const txt = scene.add
    .text(400, 178, t('battle.waveBanner', { wave }), {
      fontFamily: UI_FONT,
      fontSize: '28px',
      fontStyle: 'bold',
      color: '#ffe07d',
      stroke: '#160d0a',
      strokeThickness: 5,
    })
    .setOrigin(0.5)
    .setDepth(751);

  scene.tweens.add({
    targets: [box, txt],
    alpha: 0,
    delay: 950,
    duration: 450,
    onComplete: () => {
      box.destroy();
      txt.destroy();
    },
  });
}

export function showArenaOutcomeModal(
  scene: Phaser.Scene,
  campaign: CampaignManager,
  config: ArenaBattleConfig,
  outcome: 'victory' | 'defeat' | 'draw',
  snap: RoundSnapshot,
): void {
  const result: ArenaBattleOutcomeResult = campaign.mutate((save) =>
    applyArenaBattleOutcome(save, config, outcome, {
      survivalWave: snap.survivalWave ?? 1,
    }),
  );
  SaveManager.save(campaign);

  const presentOutcomeBox = () => {
    const vp = computePhysicalViewport();
    scene.add.rectangle(400, 300, Math.max(800, vp.worldW + 20), Math.max(600, vp.worldH + 20), 0x0b0807, 0.72).setDepth(790);
    const boxCol = outcome === 'victory' ? 0x264428 : outcome === 'draw' ? 0x3b3526 : 0x452220;
    const borderCol = outcome === 'victory' ? 0xf2c94c : 0xc49c54;
    drawParchmentPanel(scene, 400, 300, 480, 296, boxCol, borderCol, 0.98).setDepth(791);

    const titleText =
      config.kind === 'coop_survival' && outcome === 'victory'
        ? t('battle.survWinTitle')
        : config.kind === 'coop_survival'
          ? t('battle.survEndTitle', { wave: snap.survivalWave ?? 1 })
          : outcome === 'victory'
            ? t('battle.victory')
            : outcome === 'draw'
              ? t('battle.draw')
              : t('battle.defeat');

    scene.add.text(400, 198, titleText, {
      fontFamily: UI_FONT,
      fontSize: '26px',
      fontStyle: 'bold',
      color: outcome === 'victory' ? '#ffe07d' : outcome === 'draw' ? '#e5d4a8' : '#ffb3a7',
    }).setOrigin(0.5).setDepth(792);

    const lines: string[] = [];
    if (result.goldEarned > 0) {
      lines.push(t('battle.survGold', { gold: result.goldEarned }));
    }
    if (result.rankChange) {
      const tier = getPvpRankTier(result.rankChange.newRank);
      const meterStr = result.rankChange.newCount >= 0 ? `+${result.rankChange.newCount}` : `${result.rankChange.newCount}`;
      lines.push(t('outcome.pvpRankLine', { rank: t(tier.i18nKey), meter: meterStr, honor: result.honorGained }));
    }
    if (result.tournamentAward) {
      const save = campaign.getSave();
      const tour = save.tournament;
      lines.push(t('outcome.tourNextLine', {
        stage: tour?.currentStage ?? 1,
        silver: tour?.silverSkulls ?? 0,
        gold: tour?.goldSkulls ?? 0,
      }));
      if (result.tournamentAward.awardedSkull === 'gold') lines.push(t('tour.skullAnimGold'));
      else if (result.tournamentAward.awardedSkull === 'silver') lines.push(t('tour.skullAnimSilver'));
    }
    if (result.towerReward) {
      const totalItems = result.towerReward.items.reduce((sum, it) => sum + it.qty, 0);
      lines.push(t('outcome.towerLine', {
        floor: result.towerReward.clearedFloor,
        packVal: result.towerReward.packValue.toLocaleString(),
        items: totalItems,
      }));
    }
    if (result.commanderPromotedTo) {
      const cmdDef = getCommanderRankById(result.commanderPromotedTo);
      lines.push(t('outcome.cmdPromo', { name: t(cmdDef.key) }));
    }
    if (result.unlockedFlagIds.length > 0) {
      lines.push(t('rankChange.unlockFlags', { count: result.unlockedFlagIds.length }));
    }

    scene.add.text(400, 272, lines.join('\n'), {
      fontFamily: UI_FONT,
      fontSize: '12.5px',
      color: '#faefd8',
      align: 'center',
      wordWrap: { width: 430 },
    }).setOrigin(0.5).setDepth(792);

    if (result.towerReward) {
      const rw = result.towerReward;
      const openPackModal = (state: BoosterModalState) => {
        const modal = renderBoosterRewardModal(scene, {
          state,
          playerGold: campaign.getSave().gold,
          onSelect: (idx) => {
            modal.destroy(true);
            openPackModal({ ...state, selectedIdx: idx });
          },
          onPage: (nextPage) => {
            modal.destroy(true);
            openPackModal({ ...state, page: nextPage });
          },
          onClose: () => modal.destroy(true),
        }).setDepth(850);
      };

      createMedievalButton(
        scene,
        295,
        382,
        196,
        36,
        t('outcome.towerOpenPack'),
        () => openPackModal({ pack: rw.pack, items: rw.items, page: 0, selectedIdx: 0 }),
        { bg: 0x7a2f4b, hover: 0xa13e63, fontSize: '12px' },
      ).container.setDepth(792);

      createMedievalButton(
        scene,
        505,
        382,
        180,
        36,
        t('outcome.arenaBack'),
        () => scene.scene.start('BattleSelectionScene', { panel: config.returnPanel }),
        { bg: 0x326e38, hover: 0x45944d, fontSize: '13px' },
      ).container.setDepth(792);
    } else {
      createMedievalButton(
        scene,
        400,
        382,
        200,
        36,
        t('outcome.arenaBack'),
        () => scene.scene.start('BattleSelectionScene', { panel: config.returnPanel }),
        { bg: 0x326e38, hover: 0x45944d, fontSize: '13px' },
      ).container.setDepth(792);
    }
  };

  if (result.rankChange && (result.rankChange.promoted || result.rankChange.demoted)) {
    openRankChangeOverlay(
      scene,
      result.rankChange,
      result.unlockedFlagIds.length,
      presentOutcomeBox,
    );
  } else {
    presentOutcomeBox();
  }
}
