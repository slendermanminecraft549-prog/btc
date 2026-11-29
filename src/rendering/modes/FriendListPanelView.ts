import Phaser from 'phaser';
import { getCommanderRankById, getPvpRankTier, COMMANDER_RANKS_24 } from '../../data/ranking.data';
import { t } from '../../i18n';
import type { FriendEntry, OpponentArmySpec } from '../../shared/types';
import type { CampaignManager } from '../../simulation/economy/CampaignManager';
import { ensureFriendsState, removeFriendById } from '../../simulation/economy/FriendManager';
import { SaveManager } from '../../simulation/economy/SaveManager';
import { createFlagBadge } from '../FlagRenderer';
import { createMedievalButton, drawParchmentPanel } from '../MedievalUi';
import { UI_FONT } from '../SwfAssetCatalog';
import { mountCanvasTextInput } from './DomInputHelper';
import { createModalOverlay, createRankEmblemSprite } from './RankEmblemView';

function openRenamePlayerModal(
  scene: Phaser.Scene,
  currentName: string,
  onSaveName: (name: string) => void,
): void {
  const overlay = createModalOverlay(scene, 825, 0.72);
  const box = drawParchmentPanel(scene, 400, 300, 360, 170, 0x201712, 0xd4aa59, 0.99);
  overlay.add([
    box,
    scene.add.text(400, 240, t('friend.nameLabel'), {
      fontFamily: UI_FONT, fontSize: '13px', fontStyle: 'bold', color: '#ffe07d',
    }).setOrigin(0.5),
  ]);
  const input = mountCanvasTextInput(scene, {
    x: 400, y: 284, width: 290, height: 30, value: currentName, maxLength: 24,
  });
  const cleanup = () => {
    input.destroy();
    overlay.destroy(true);
  };
  overlay.add([
    createMedievalButton(scene, 336, 344, 108, 30, t('common.confirm'), () => {
      const clean = input.getValue().trim();
      cleanup();
      if (clean) onSaveName(clean);
    }, { bg: 0x326e38, hover: 0x45944d, fontSize: '11px' }).container,
    createMedievalButton(scene, 464, 344, 108, 30, t('common.cancel'), cleanup, {
      bg: 0x5c2622, hover: 0x7d3530, fontSize: '11px',
    }).container,
  ]);
}

export function renderFriendListSidebar(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  campaign: CampaignManager,
  scrollOffset: number,
  callbacks: {
    onScroll: (nextOffset: number) => void;
    onAddFriend: () => void;
    onOpenString: () => void;
    onChallengeFriend: (friend: FriendEntry) => void;
    onRefresh: () => void;
    onQuickFightOpp?: (opp: OpponentArmySpec) => void;
  },
): void {
  const cx = 657;
  const save = campaign.getSave();
  const cmdRank = getCommanderRankById(save.commanderRankId ?? 1);
  const nextCmd = COMMANDER_RANKS_24[cmdRank.id] ?? null;
  const honor = save.honorPoints ?? 0;

  // Top Commander Profile Plaque (24 tiers)
  container.add(drawParchmentPanel(scene, cx, 152, 254, 118, 0x1e1611, 0xd4aa59, 0.95));
  container.add([
    scene.add.text(cx, 105, t('arena.cmdHeader'), {
      fontFamily: UI_FONT, fontSize: '10px', fontStyle: 'bold', color: '#ffe07d',
    }).setOrigin(0.5),
    createFlagBadge(scene, 566, 146, 44, save.flag, () => scene.scene.start('FlagScene')),
    scene.add.text(598, 124, save.playerName ?? 'Commander', {
      fontFamily: UI_FONT, fontSize: '12px', fontStyle: 'bold', color: '#faefd8',
    }),
    scene.add.text(598, 142, `[${cmdRank.id}/24] ${t(cmdRank.key)}`, {
      fontFamily: UI_FONT, fontSize: '11px', fontStyle: 'bold', color: '#9cf0a8',
    }),
    scene.add.text(598, 160, nextCmd
      ? t('arena.honorLine', { honor, next: nextCmd.minHonor })
      : t('arena.honorMax', { honor }), {
      fontFamily: UI_FONT, fontSize: '9.5px', color: '#c7b8a1',
    }),
    createMedievalButton(scene, 742, 190, 62, 22, t('arena.editNameBtn'), () => {
      openRenamePlayerModal(scene, save.playerName ?? 'Commander', (nextName) => {
        campaign.mutate((s) => { s.playerName = nextName; });
        SaveManager.save(campaign);
        callbacks.onRefresh();
      });
    }, { bg: 0x3b2c20, fontSize: '9px' }).container,
  ]);

  // Friend List Panel
  const friends = ensureFriendsState(save);
  const perPage = 4;
  const maxOffset = Math.max(0, friends.length - perPage);
  const safeOffset = Math.max(0, Math.min(maxOffset, scrollOffset));

  container.add(drawParchmentPanel(scene, cx, 402, 254, 362, 0x1a130f, 0xc49c54, 0.94));
  container.add(
    scene.add.text(cx, 235, t('friend.listTitle', { count: friends.length }), {
      fontFamily: UI_FONT, fontSize: '11px', fontStyle: 'bold', color: '#ffe07d',
    }).setOrigin(0.5),
  );

  const visible = friends.slice(safeOffset, safeOffset + perPage);
  visible.forEach((fr, idx) => {
    const ry = 282 + idx * 60;
    const tier = getPvpRankTier(fr.rank1000);
    container.add(drawParchmentPanel(scene, cx, ry, 236, 54, 0x261d17, 0x7a5f3b, 0.92));
    container.add(createFlagBadge(scene, 560, ry, 34, fr.flag));
    container.add(createRankEmblemSprite(scene, 592, ry + 8, 22, fr.rank1000));
    container.add([
      scene.add.text(582, ry - 16, fr.name, {
        fontFamily: UI_FONT, fontSize: '11px', fontStyle: 'bold', color: '#faefd8',
      }),
      scene.add.text(606, ry + 2, t(tier.i18nKey), {
        fontFamily: UI_FONT, fontSize: '9px', color: tier.colorHex,
      }),
      createMedievalButton(scene, 718, ry, 46, 26, t('friend.fightBtn'), () => callbacks.onChallengeFriend(fr), {
        bg: 0x326e38, hover: 0x45944d, fontSize: '9.5px',
      }).container,
      createMedievalButton(scene, 756, ry, 22, 26, '✕', () => {
        campaign.mutate((s) => removeFriendById(s, fr.id));
        SaveManager.save(campaign);
        callbacks.onRefresh();
      }, { bg: 0x6b2824, hover: 0x8f3631, fontSize: '9.5px' }).container,
    ]);
  });

  if (friends.length > perPage) {
    container.add([
      createMedievalButton(scene, 622, 502, 54, 20, '▲', () => callbacks.onScroll(Math.max(0, safeOffset - 1)), {
        disabled: safeOffset === 0, fontSize: '9px',
      }).container,
      createMedievalButton(scene, 692, 502, 54, 20, '▼', () => callbacks.onScroll(Math.min(maxOffset, safeOffset + 1)), {
        disabled: safeOffset >= maxOffset, fontSize: '9px',
      }).container,
    ]);
  }

  container.add([
    createMedievalButton(scene, 592, 546, 114, 34, t('friend.addBtn'), callbacks.onAddFriend, {
      bg: 0x364f33, hover: 0x486b44, fontSize: '10px',
    }).container,
    createMedievalButton(scene, 720, 546, 114, 34, t('friend.stringBtn'), callbacks.onOpenString, {
      bg: 0x3d2e4f, hover: 0x553f6e, fontSize: '9.5px',
    }).container,
  ]);
}
