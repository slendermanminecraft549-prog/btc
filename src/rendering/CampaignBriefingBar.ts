import Phaser from 'phaser';
import { getCampaignStage } from '../data/campaign.data';
import { getEquipment } from '../data/itemsExtra.data';
import { getStageText, t } from '../i18n';
import type { CampaignSaveV2 } from '../shared/types';
import { GRINDING_GOLD_REWARD } from '../simulation/economy/DailyRewardManager';
import { buildPlayerDeployPlan } from '../simulation/squads/ArmyDeployer';
import { createItemTile } from './EquipmentIcon';
import { createMedievalButton, drawPanel } from './MedievalUi';
import { UI_FONT } from './SwfAssetCatalog';
import { fitTextToWidth, UI_THEME } from './UiTheme';

export function renderCampaignBriefingBar(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  selectedStageId: number,
  save: CampaignSaveV2,
  onOpenStory: (stageId: number) => void,
  onFight: (stageId: number) => void,
): void {
  const stage = getCampaignStage(selectedStageId);
  const stText = getStageText(stage);
  const cleared = save.completedStages.includes(stage.id);
  const deployedCount = buildPlayerDeployPlan(save).entries.reduce((s, e) => s + e.quantity, 0);

  const bar = drawPanel(scene, 400, 520, 768, 128, {
    fill: UI_THEME.bgPanel,
    border: UI_THEME.borderGold,
    radius: 10,
    rivets: true,
  });

  const title = scene.add.text(34, 470, t('camp.stagePrefix', { code: stage.code, name: stText.name }), {
    fontFamily: UI_FONT,
    fontSize: '14px',
    fontStyle: 'bold',
    color: UI_THEME.goldText,
    stroke: '#0a0c0f',
    strokeThickness: 2.5,
  });
  fitTextToWidth(title, 390);

  const rawStory = stText.story.replace(/\s+/g, ' ').trim();
  const preview = rawStory.length > 175 ? `${rawStory.slice(0, 172)}...` : rawStory;
  const story = scene.add.text(34, 496, preview, {
    fontFamily: UI_FONT,
    fontSize: '11px',
    lineSpacing: 3,
    color: UI_THEME.textPrimary,
    wordWrap: { width: 396 },
    maxLines: 4,
  });

  const goldVal = cleared ? GRINDING_GOLD_REWARD : stage.goldReward;
  const hasItemRewards = !cleared && stage.itemRewards.length > 0;
  const rewTitle = scene.add.text(
    450,
    472,
    hasItemRewards ? t('camp.firstReward', { gold: goldVal }) : t('camp.replayReward', { gold: goldVal }),
    { fontFamily: UI_FONT, fontSize: '11px', fontStyle: 'bold', color: '#8ef0a2' },
  );
  fitTextToWidth(rewTitle, 175);

  container.add([bar, title, story, rewTitle]);

  if (hasItemRewards) {
    stage.itemRewards.slice(0, 3).forEach((rw, idx) => {
      const def = getEquipment(rw.itemId);
      if (!def) return;
      const tile = createItemTile(scene, {
        x: 472 + idx * 46,
        y: 522,
        size: 40,
        item: def,
        qty: rw.qty,
        variant: 'collection',
      });
      container.add(tile);
    });
  }

  const storyBtn = createMedievalButton(
    scene,
    696,
    492,
    132,
    34,
    t('camp.readStory'),
    () => onOpenStory(stage.id),
    { variant: 'secondary', fontSize: '11px' },
  );

  const fightBtn = createMedievalButton(
    scene,
    696,
    542,
    132,
    44,
    deployedCount > 0 ? t('camp.fight') : t('camp.noUnits'),
    () => onFight(stage.id),
    {
      variant: 'success',
      fontSize: '13px',
      disabled: deployedCount <= 0,
    },
  );
  container.add([storyBtn.container, fightBtn.container]);
}
