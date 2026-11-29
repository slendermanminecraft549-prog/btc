import Phaser from 'phaser';
import { getEquipment } from '../data/itemsExtra.data';
import { t } from '../i18n';
import { getItemName } from '../i18n/itemFormatter';
import type { CampaignManager } from '../simulation/economy/CampaignManager';
import {
  claimDailyReward,
  DAILY_GOLD_TIERS,
  getNextDailyStreakDay,
} from '../simulation/economy/DailyRewardManager';
import { SaveManager } from '../simulation/economy/SaveManager';
import { gameAudio } from './AudioManager';
import { createItemTile } from './EquipmentIcon';
import { showGoldRewardModal } from './GoldRewardModal';
import { createMedievalButton, drawParchmentPanel } from './MedievalUi';
import { UI_FONT } from './SwfAssetCatalog';
import { computePhysicalViewport } from './ViewportManager';

export function showDailyRewardModal(
  scene: Phaser.Scene,
  campaign: CampaignManager,
  onDone?: () => void,
): void {
  const root = scene.add.container(0, 0).setDepth(910);
  const vp = computePhysicalViewport();
  const nextDay = getNextDailyStreakDay(campaign.getSave());

  const overlay = scene.add
    .rectangle(400, 300, vp.worldW + 24, vp.worldH + 24, 0x070505, 0.76)
    .setInteractive();
  const panel = drawParchmentPanel(scene, 400, 300, 620, 340, 0x221814, 0xe0b458, 0.98);
  const title = scene.add
    .text(400, 166, t('daily.title'), {
      fontFamily: UI_FONT,
      fontSize: '24px',
      fontStyle: 'bold',
      color: '#ffe27a',
    })
    .setOrigin(0.5);
  const sub = scene.add
    .text(400, 198, t('daily.sub'), {
      fontFamily: UI_FONT,
      fontSize: '12px',
      color: '#e6d8c0',
    })
    .setOrigin(0.5);

  root.add([overlay, panel, title, sub]);

  for (let d = 1; d <= 5; d++) {
    const cx = 148 + (d - 1) * 126;
    const isToday = d === nextDay;
    const isPast = d < nextDay;
    const card = drawParchmentPanel(
      scene,
      cx,
      290,
      112,
      138,
      isToday ? 0x332417 : 0x18120f,
      isToday ? 0xffdf6b : isPast ? 0x5c8a47 : 0x6e593a,
      0.96,
    );
    const dayTxt = scene.add
      .text(cx, 238, t('daily.dayFmt', { day: d }), {
        fontFamily: UI_FONT,
        fontSize: '12px',
        fontStyle: 'bold',
        color: isToday ? '#ffe27a' : '#d8cab4',
      })
      .setOrigin(0.5);
    const rwTxt = scene.add
      .text(
        cx,
        290,
        d <= 4 ? t('daily.goldFmt', { gold: DAILY_GOLD_TIERS[d - 1] }) : t('daily.packLabel'),
        {
          fontFamily: UI_FONT,
          fontSize: '14px',
          fontStyle: 'bold',
          color: d === 5 ? '#7ed6ff' : '#9cf0a8',
          align: 'center',
        },
      )
      .setOrigin(0.5);
    const badgeTxt = isToday
      ? t('daily.todayBadge')
      : isPast
        ? t('daily.claimedBadge')
        : '';
    const badge = scene.add
      .text(cx, 336, badgeTxt, {
        fontFamily: UI_FONT,
        fontSize: '10px',
        fontStyle: 'bold',
        color: isToday ? '#ffd54f' : '#8fd182',
      })
      .setOrigin(0.5);
    root.add([card, dayTxt, rwTxt, badge]);
  }

  const handleClaim = (): void => {
    const res = campaign.mutate((s) => claimDailyReward(s));
    SaveManager.save(campaign);
    root.destroy(true);
    if (!res.claimed) {
      onDone?.();
      return;
    }
    gameAudio.playSfx(scene, 'SFX_CASH', 0.55);
    if (res.goldEarned > 0) {
      showGoldRewardModal(scene, res.goldEarned, 'daily', onDone);
      return;
    }
    showDailyPackModal(scene, res.itemsGranted[0]?.itemId, onDone);
  };

  const claimBtn = createMedievalButton(scene, 400, 412, 230, 40, t('daily.claimBtn'), handleClaim, {
    bg: 0x3b592c,
    hover: 0x4f783b,
    fontSize: '13px',
  });
  const xBtn = createMedievalButton(scene, 684, 154, 28, 26, '✕', handleClaim, {
    bg: 0x6b2c25,
    hover: 0x8f3a31,
    fontSize: '12px',
  });
  root.add([claimBtn.container, xBtn.container]);
}

function showDailyPackModal(
  scene: Phaser.Scene,
  itemId: string | undefined,
  onDone?: () => void,
): void {
  const def = itemId ? getEquipment(itemId) : undefined;
  if (!def) {
    onDone?.();
    return;
  }
  const root = scene.add.container(0, 0).setDepth(930);
  const vp = computePhysicalViewport();
  const overlay = scene.add
    .rectangle(400, 300, vp.worldW + 24, vp.worldH + 24, 0x070505, 0.74)
    .setInteractive();
  const panel = drawParchmentPanel(scene, 400, 300, 420, 260, 0x221914, 0x6dc5ff, 0.98);
  const title = scene.add
    .text(400, 206, t('daily.packLabel'), {
      fontFamily: UI_FONT,
      fontSize: '22px',
      fontStyle: 'bold',
      color: '#8ee0ff',
    })
    .setOrigin(0.5);
  const tile = createItemTile(scene, { x: 400, y: 276, size: 64, item: def, qty: 1 });
  const nameTxt = scene.add
    .text(400, 326, getItemName(def), {
      fontFamily: UI_FONT,
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#ffe27a',
    })
    .setOrigin(0.5);
  const okBtn = createMedievalButton(
    scene,
    400,
    380,
    160,
    36,
    t('goldReward.ok'),
    () => {
      root.destroy(true);
      onDone?.();
    },
    { bg: 0x3b592c, hover: 0x4f783b, fontSize: '13px' },
  );
  root.add([overlay, panel, title, tile, nameTxt, okBtn.container]);
}
