import Phaser from 'phaser';
import { getPvpRankTier } from '../../data/ranking.data';
import { SWF_ANGELIC_SQUAD_STRING } from '../../data/swfSampleArmies.data';
import { t } from '../../i18n';
import type { FriendEntry, OpponentArmySpec } from '../../shared/types';
import { computePresetTotalPoints } from '../../simulation/economy/ArmyStringCodec';
import type { CampaignManager } from '../../simulation/economy/CampaignManager';
import { addFriendFromString, getFriendDecodedArmy } from '../../simulation/economy/FriendManager';
import { SaveManager } from '../../simulation/economy/SaveManager';
import { ARMY_PRESET_COUNT, getArmyMaxPoints } from '../../simulation/economy/SquadGridPlacer';
import { createFlagBadge } from '../FlagRenderer';
import { createMedievalButton, drawParchmentPanel, type MedievalBtn } from '../MedievalUi';
import { UI_FONT } from '../SwfAssetCatalog';
import { mountCanvasTextInput } from './DomInputHelper';
import { createModalOverlay, createRankEmblemSprite } from './RankEmblemView';

export function openAddFriendModal(
  scene: Phaser.Scene,
  campaign: CampaignManager,
  onAdded: () => void,
): void {
  const overlay = createModalOverlay(scene, 820, 0.76);
  const box = drawParchmentPanel(scene, 400, 300, 560, 330, 0x201712, 0xd4aa59, 0.99);
  overlay.add(box);

  overlay.add([
    scene.add.text(400, 162, t('friend.addTitle'), {
      fontFamily: UI_FONT, fontSize: '15px', fontStyle: 'bold', color: '#ffe07d',
    }).setOrigin(0.5),
    scene.add.text(145, 198, t('friend.nameLabel'), {
      fontFamily: UI_FONT, fontSize: '11px', color: '#dfd2bc',
    }),
    scene.add.text(145, 256, t('friend.stringLabel'), {
      fontFamily: UI_FONT, fontSize: '11px', color: '#dfd2bc',
    }),
  ]);

  const nameField = mountCanvasTextInput(scene, {
    x: 400, y: 230, width: 510, height: 28, placeholder: 'SirArthur', maxLength: 24,
  });
  const strField = mountCanvasTextInput(scene, {
    x: 400, y: 314, width: 510, height: 70, multiline: true, placeholder: 'BC2:... / SWF [A]...',
  });

  const errTxt = scene.add.text(400, 366, '', {
    fontFamily: UI_FONT, fontSize: '11px', color: '#ff8c7a',
  }).setOrigin(0.5);
  overlay.add(errTxt);

  const sampleBtn = createMedievalButton(scene, 206, 412, 134, 28, 'SWF Sample', () => {
    if (!nameField.getValue().trim()) nameField.setValue('Seraphim');
    strField.setValue(SWF_ANGELIC_SQUAD_STRING);
  }, { bg: 0x3b2c20, fontSize: '10px' });

  const cleanup = () => {
    nameField.destroy();
    strField.destroy();
    overlay.destroy(true);
  };

  const saveBtn = createMedievalButton(scene, 376, 412, 136, 30, t('friend.saveBtn'), () => {
    const res = campaign.mutate((s) => addFriendFromString(s, nameField.getValue(), strField.getValue()));
    if (!res.ok) {
      errTxt.setText(t(res.errorKey));
      return;
    }
    SaveManager.save(campaign);
    cleanup();
    onAdded();
  }, { bg: 0x326e38, hover: 0x45944d, fontSize: '11px' });

  const cancelBtn = createMedievalButton(scene, 536, 412, 112, 30, t('common.cancel'), cleanup, {
    bg: 0x5c2622, hover: 0x7d3530, fontSize: '11px',
  });

  overlay.add([sampleBtn.container, saveBtn.container, cancelBtn.container]);
}

export function openFriendArmySelectModal(
  scene: Phaser.Scene,
  campaign: CampaignManager,
  friend: FriendEntry,
  onStartBattle: (opponent: OpponentArmySpec, playerArmyIndex: number) => void,
): void {
  const overlay = createModalOverlay(scene, 820, 0.76);
  const box = drawParchmentPanel(scene, 400, 300, 620, 390, 0x201712, 0xd4aa59, 0.99);
  overlay.add(box);

  const save = campaign.getSave();
  let selectedArmyIdx = save.activeArmyIndex ?? 0;
  let friendCap: 500 | 1000 = 1000;

  overlay.add(
    scene.add.text(400, 132, t('friend.selectTitle', { name: friend.name }), {
      fontFamily: UI_FONT, fontSize: '16px', fontStyle: 'bold', color: '#ffe07d',
    }).setOrigin(0.5),
  );

  overlay.add(createFlagBadge(scene, 200, 210, 62, save.flag));
  overlay.add(createFlagBadge(scene, 600, 210, 62, friend.flag));
  overlay.add(createRankEmblemSprite(scene, 540, 210, 42, friend.rank1000));
  overlay.add(
    scene.add.text(400, 210, 'VS', {
      fontFamily: UI_FONT, fontSize: '24px', fontStyle: 'bold', color: '#f2bf57',
    }).setOrigin(0.5),
  );

  const playerInfoTxt = scene.add.text(200, 260, '', {
    fontFamily: UI_FONT, fontSize: '11px', color: '#9cf0a8', align: 'center',
  }).setOrigin(0.5);
  const friendInfoTxt = scene.add.text(600, 260, '', {
    fontFamily: UI_FONT, fontSize: '11px', color: '#ffb3a7', align: 'center',
  }).setOrigin(0.5);
  overlay.add([playerInfoTxt, friendInfoTxt]);

  overlay.add(scene.add.text(120, 302, t('friend.pickYourArmy'), { fontFamily: UI_FONT, fontSize: '11px', color: '#dfd2bc' }));
  const armyBtns: MedievalBtn[] = [];
  const capBtns: MedievalBtn[] = [];

  const refresh = () => {
    const preset = save.armies?.[selectedArmyIdx];
    const pts = preset ? computePresetTotalPoints(preset, preset.units ?? save.units) : 0;
    const cnt = preset ? preset.squads.reduce((s, q) => s + q.length, 0) : 0;
    playerInfoTxt.setText(`${preset?.name ?? 'Army'}\n${pts}/${getArmyMaxPoints(selectedArmyIdx)}p • ${cnt}`);

    const fSpec = getFriendDecodedArmy(friend, friendCap);
    const fCnt = fSpec ? fSpec.preset.squads.reduce((s, q) => s + q.length, 0) : 0;
    const fTier = getPvpRankTier(friendCap === 500 ? friend.rank500 : friend.rank1000);
    friendInfoTxt.setText(`${fSpec?.name ?? friend.name}\n${t('friend.pickTargetCap', { pts: fSpec?.totalPoints ?? 0, count: fCnt, name: friend.name })}\n${t(fTier.i18nKey)}`);
    armyBtns.forEach((b, i) => b.setActive(i === selectedArmyIdx));
    capBtns[0]?.setActive(friendCap === 1000);
    capBtns[1]?.setActive(friendCap === 500);
  };

  for (let i = 0; i < ARMY_PRESET_COUNT; i += 1) {
    const b = createMedievalButton(scene, 160 + i * 74, 336, 68, 28, t('pvp.armyTab', { idx: i + 1 }), () => {
      selectedArmyIdx = i;
      refresh();
    }, { fontSize: '10px' });
    armyBtns.push(b);
    overlay.add(b.container);
  }

  capBtns.push(
    createMedievalButton(scene, 565, 336, 64, 28, '1000p', () => { friendCap = 1000; refresh(); }, { fontSize: '10px' }),
    createMedievalButton(scene, 636, 336, 64, 28, '500p', () => { friendCap = 500; refresh(); }, { fontSize: '10px' }),
  );
  overlay.add([capBtns[0].container, capBtns[1].container]);

  const fightBtn = createMedievalButton(scene, 320, 424, 190, 36, t('friend.fightBtnBig'), () => {
    const opp = getFriendDecodedArmy(friend, friendCap);
    if (!opp) return;
    overlay.destroy(true);
    onStartBattle(opp, selectedArmyIdx);
  }, { bg: 0x326e38, hover: 0x45944d, fontSize: '12px' });

  const closeBtn = createMedievalButton(scene, 510, 424, 120, 34, t('common.cancel'), () => overlay.destroy(true), {
    bg: 0x5c2622, hover: 0x7d3530, fontSize: '11px',
  });
  overlay.add([fightBtn.container, closeBtn.container]);
  refresh();
}
