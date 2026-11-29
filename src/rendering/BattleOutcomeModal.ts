import Phaser from 'phaser';
import { getCampaignStage } from '../data/campaign.data';
import { getEquipment } from '../data/itemsExtra.data';
import { getStageText, t } from '../i18n';
import type { ActStageDef } from '../shared/types';
import type { StageVictoryGrant, SurvivalResultGrant } from '../simulation/economy/CampaignManager';
import { createItemTile } from './EquipmentIcon';
import { showGoldRewardModal } from './GoldRewardModal';
import { createMedievalButton, drawParchmentPanel } from './MedievalUi';
import { UI_FONT } from './SwfAssetCatalog';
import { computePhysicalViewport } from './ViewportManager';

export function showCampaignOutcomeModal(
  scene: Phaser.Scene,
  stage: ActStageDef,
  outcome: 'victory' | 'defeat' | 'draw',
  grant: StageVictoryGrant | null,
  consolationGold = 0,
): void {
  const vp = computePhysicalViewport();
  scene.add.rectangle(400, 300, vp.worldW + 24, vp.worldH + 24, 0x090707, 0.72).setDepth(800);
  drawParchmentPanel(scene, 400, 296, 584, 404, 0x1c1411, 0xb0884a, 0.97).setDepth(801);

  const isWin = outcome === 'victory';
  scene.add
    .text(400, 138, isWin ? t('battle.victory') : outcome === 'draw' ? t('battle.draw') : t('battle.defeat'), {
      fontFamily: UI_FONT,
      fontSize: '34px',
      fontStyle: 'bold',
      color: isWin ? '#ffdf6b' : '#f26a5e',
    })
    .setOrigin(0.5)
    .setDepth(802);

  const stText = getStageText(stage);

  if (grant) {
    const unlock = grant.unlockedStage
      ? t('battle.unlockStage', { code: getCampaignStage(grant.unlockedStage).code })
      : '';
    scene.add
      .text(400, 178, t('battle.goldReward', { gold: grant.goldEarned, unlock }), {
        fontFamily: UI_FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#a8f5b8',
      })
      .setOrigin(0.5)
      .setDepth(802);

    const hasItems = grant.itemsGranted.length > 0;
    const storyY = hasItems ? 242 : 278;
    const endRaw = stText.endStory.trim();
    const endPreview = endRaw.length > 260 ? `${endRaw.slice(0, 257)}...` : endRaw;
    drawParchmentPanel(scene, 400, storyY, 508, hasItems ? 92 : 148, 0x16100d, 0x8f7443, 0.94).setDepth(802);
    scene.add
      .text(400, storyY, endPreview, {
        fontFamily: UI_FONT,
        fontSize: '12px',
        lineSpacing: 3,
        color: '#efe3ce',
        align: 'center',
        wordWrap: { width: 480 },
      })
      .setOrigin(0.5)
      .setDepth(803);

    grant.itemsGranted.slice(0, 4).forEach((rw, idx) => {
      const def = getEquipment(rw.itemId);
      if (!def) return;
      const count = Math.min(4, grant.itemsGranted.length);
      const startX = 400 - ((count - 1) * 68) / 2;
      createItemTile(scene, {
        x: startX + idx * 68,
        y: 344,
        size: 52,
        item: def,
        qty: rw.qty,
      }).setDepth(803);
    });
  } else {
    drawParchmentPanel(scene, 400, 268, 496, 112, 0x16100d, 0x8f7443, 0.94).setDepth(802);
    scene.add
      .text(400, 268, t('battle.defeatHint'), {
        fontFamily: UI_FONT,
        fontSize: '13px',
        lineSpacing: 4,
        color: '#f2e4cc',
        align: 'center',
        wordWrap: { width: 456 },
      })
      .setOrigin(0.5)
      .setDepth(803);
  }

  const b1 = createMedievalButton(scene, 400, 444, 180, 38, t('battle.campaignMap'), () =>
    scene.scene.start('CampaignScene', { stageId: stage.id }),
  );
  b1.container.setDepth(804);

  if (grant?.isGrinding) {
    showGoldRewardModal(scene, grant.goldEarned, 'grinding');
  } else if (!isWin && consolationGold > 0) {
    showGoldRewardModal(scene, consolationGold, 'consolation');
  }
}

export function showSurvivalOutcomeModal(
  scene: Phaser.Scene,
  grant: SurvivalResultGrant,
  onReplay: () => void,
): void {
  const vp = computePhysicalViewport();
  scene.add.rectangle(400, 300, vp.worldW + 24, vp.worldH + 24, 0x090707, 0.74).setDepth(800);
  drawParchmentPanel(scene, 400, 296, 540, 340, 0x1c1411, 0xb0884a, 0.97).setDepth(801);

  scene.add
    .text(
      400,
      180,
      grant.victory ? t('battle.survWinTitle') : t('battle.survEndTitle', { wave: grant.reachedWave }),
      {
        fontFamily: UI_FONT,
        fontSize: '30px',
        fontStyle: 'bold',
        color: grant.victory ? '#ffdf6b' : '#f28b6b',
      },
    )
    .setOrigin(0.5)
    .setDepth(802);

  const rec = grant.isNewRecord ? t('battle.newRecord') : '';
  scene.add
    .text(400, 232, t('battle.survStats', { wave: grant.reachedWave, best: grant.bestWave, rec }), {
      fontFamily: UI_FONT,
      fontSize: '15px',
      fontStyle: 'bold',
      color: grant.isNewRecord ? '#ffe07d' : '#efe3ce',
    })
    .setOrigin(0.5)
    .setDepth(802);

  scene.add
    .text(400, 272, t('battle.survGold', { gold: grant.goldEarned.toLocaleString() }), {
      fontFamily: UI_FONT,
      fontSize: '18px',
      fontStyle: 'bold',
      color: grant.goldEarned > 0 ? '#9cf0a8' : '#cfb8a8',
    })
    .setOrigin(0.5)
    .setDepth(802);

  scene.add
    .text(400, 316, grant.goldEarned > 0 ? t('battle.survSaved') : t('battle.survNoGold'), {
      fontFamily: UI_FONT,
      fontSize: '12px',
      color: '#d4c6b4',
    })
    .setOrigin(0.5)
    .setDepth(802);

  const b1 = createMedievalButton(scene, 244, 404, 134, 38, t('battle.chooseMode'), () =>
    scene.scene.start('SurvivalSelectScene'),
  );
  const b2 = createMedievalButton(
    scene,
    400,
    404,
    134,
    38,
    t('battle.armyBook'),
    () => scene.scene.start('ArmyFormationScene'),
    { bg: 0x3b592c, hover: 0x4f783b },
  );
  const b3 = createMedievalButton(scene, 556, 404, 134, 38, t('battle.replay'), onReplay, {
    bg: 0x783a1d,
    hover: 0xa14e27,
  });

  [b1, b2, b3].forEach((b) => b.container.setDepth(804));
}
