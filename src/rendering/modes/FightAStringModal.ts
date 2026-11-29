import Phaser from 'phaser';
import {
  SWF_ANGELIC_SQUAD_STRING,
  SWF_DEATH_KNIGHTS_STRING,
} from '../../data/swfSampleArmies.data';
import { t } from '../../i18n';
import type { DecodedArmyPayload, OpponentArmySpec } from '../../shared/types';
import { decodeArmyString, encodeArmyString } from '../../simulation/economy/ArmyStringCodec';
import type { CampaignManager } from '../../simulation/economy/CampaignManager';
import { addFriendFromString } from '../../simulation/economy/FriendManager';
import { buildOpponentFromRawString } from '../../simulation/economy/OpponentGenerator';
import { SaveManager } from '../../simulation/economy/SaveManager';
import { ARMY_PRESET_COUNT, getArmyMaxPoints } from '../../simulation/economy/SquadGridPlacer';
import { createMedievalButton, drawParchmentPanel, type MedievalBtn } from '../MedievalUi';
import { UI_FONT } from '../SwfAssetCatalog';
import { mountCanvasTextInput } from './DomInputHelper';
import { createModalOverlay } from './RankEmblemView';

export function openFightAStringModal(
  scene: Phaser.Scene,
  campaign: CampaignManager,
  onStartBattle: (opponent: OpponentArmySpec, playerArmyIndex: number) => void,
  onFriendsChanged?: () => void,
): void {
  const overlay = createModalOverlay(scene, 820, 0.78);
  const box = drawParchmentPanel(scene, 400, 300, 700, 500, 0x201712, 0xd4aa59, 0.99);
  overlay.add(box);

  let selectedPlayerArmy = campaign.getSave().activeArmyIndex ?? 0;
  let exportArmyIdx = selectedPlayerArmy;
  let selectedSwfSlot = 0;
  let currentDecoded: DecodedArmyPayload | null = null;

  overlay.add([
    scene.add.text(400, 74, t('str.title'), {
      fontFamily: UI_FONT, fontSize: '15px', fontStyle: 'bold', color: '#ffe07d',
    }).setOrigin(0.5),
    scene.add.text(72, 102, t('str.importHdr'), {
      fontFamily: UI_FONT, fontSize: '12px', fontStyle: 'bold', color: '#f5d27a',
    }),
  ]);

  const previewTxt = scene.add.text(400, 198, t('str.previewEmpty'), {
    fontFamily: UI_FONT, fontSize: '11px', color: '#d6c5ab', align: 'center', wordWrap: { width: 640 },
  }).setOrigin(0.5);
  overlay.add(previewTxt);

  const slotContainer = scene.add.container(0, 0);
  overlay.add(slotContainer);

  const fightBtn = createMedievalButton(
    scene, 446, 260, 146, 30, t('str.fightBtn'),
    () => {
      const opp = buildOpponentFromRawString(importField.getValue(), selectedSwfSlot);
      if (!opp) return;
      closeModal();
      onStartBattle(opp, selectedPlayerArmy);
    },
    { bg: 0x326e38, hover: 0x45944d, fontSize: '11px', disabled: true },
  );

  const saveFriendBtn = createMedievalButton(
    scene, 598, 260, 132, 30, t('str.saveFriendBtn'),
    () => {
      if (!currentDecoded) return;
      const friendName = currentDecoded.ownerName || currentDecoded.armyName || 'Challenger';
      const res = campaign.mutate((s) => addFriendFromString(s, friendName, importField.getValue()));
      if (res.ok) {
        SaveManager.save(campaign);
        previewTxt.setText(t('str.savedFriend')).setColor('#9cf0a8');
        onFriendsChanged?.();
      }
    },
    { bg: 0x2e4d6b, hover: 0x3d678f, fontSize: '11px', disabled: true },
  );
  overlay.add([fightBtn.container, saveFriendBtn.container]);

  const updatePreview = (raw: string) => {
    slotContainer.removeAll(true);
    const trimmed = raw.trim();
    if (!trimmed) {
      currentDecoded = null;
      previewTxt.setText(t('str.previewEmpty')).setColor('#d6c5ab');
      fightBtn.setEnabled(false);
      saveFriendBtn.setEnabled(false);
      return;
    }
    const decoded = decodeArmyString(trimmed);
    currentDecoded = decoded;
    if (!decoded) {
      previewTxt.setText(t('str.previewErr')).setColor('#ff8c7a');
      fightBtn.setEnabled(false);
      saveFriendBtn.setEnabled(false);
      return;
    }
    if (decoded.allArmies && decoded.allArmies.length > 1) {
      decoded.allArmies.slice(0, 4).forEach((slot, idx) => {
        const sb = createMedievalButton(
          scene, 140 + idx * 124, 224, 114, 22,
          `${t('str.progressSlot', { slot: idx + 1 })} (${slot.totalPoints}p)`,
          () => {
            selectedSwfSlot = idx;
            const uCount = slot.preset.squads.reduce((a, sq) => a + sq.length, 0);
            previewTxt.setText(t('str.previewOk', {
              army: slot.preset.name,
              owner: decoded.ownerName ?? 'SWF',
              pts: slot.totalPoints,
              cap: 1000,
              count: uCount,
              fmt: decoded.format.toUpperCase(),
            }));
          },
          { fontSize: '9.5px' },
        );
        sb.setActive(idx === selectedSwfSlot);
        slotContainer.add(sb.container);
      });
    }
    const uCount = decoded.preset.squads.reduce((s, sq) => s + sq.length, 0);
    previewTxt
      .setText(t('str.previewOk', {
        army: decoded.armyName,
        owner: decoded.ownerName ?? 'Challenger',
        pts: decoded.totalPoints,
        cap: decoded.pointCap,
        count: uCount,
        fmt: decoded.format.toUpperCase(),
      }))
      .setColor('#9cf0a8');
    fightBtn.setEnabled(true);
    saveFriendBtn.setEnabled(true);
  };

  const importField = mountCanvasTextInput(scene, {
    x: 400, y: 150, width: 656, height: 52, multiline: true,
    placeholder: 'BC2:...  /  Angelic Squad[A]1[A]...',
    onInput: (val) => updatePreview(val),
  });

  // Quick SWF preset buttons
  overlay.add([
    createMedievalButton(scene, 138, 224, 130, 22, 'SWF: Angelic Squad', () => {
      importField.setValue(SWF_ANGELIC_SQUAD_STRING);
      updatePreview(SWF_ANGELIC_SQUAD_STRING);
    }, { bg: 0x3b2c20, fontSize: '9.5px' }).container,
    createMedievalButton(scene, 276, 224, 130, 22, 'SWF: Death Knights', () => {
      importField.setValue(SWF_DEATH_KNIGHTS_STRING);
      updatePreview(SWF_DEATH_KNIGHTS_STRING);
    }, { bg: 0x3b2c20, fontSize: '9.5px' }).container,
  ]);

  // Player army selector row for fighting imported string
  overlay.add(scene.add.text(72, 253, t('str.playerArmyHdr'), { fontFamily: UI_FONT, fontSize: '10.5px', color: '#dfd2bc' }));
  const pBtns: MedievalBtn[] = [];
  for (let i = 0; i < ARMY_PRESET_COUNT; i += 1) {
    const b = createMedievalButton(scene, 178 + i * 44, 260, 40, 24, `${i + 1}`, () => {
      selectedPlayerArmy = i;
      pBtns.forEach((btn, idx) => btn.setActive(idx === i));
    }, { fontSize: '10px' });
    b.setActive(i === selectedPlayerArmy);
    pBtns.push(b);
    overlay.add(b.container);
  }

  // Section 2: Export player's army string
  const divider = scene.add.rectangle(400, 294, 656, 1.5, 0x7a5f3b, 0.9);
  overlay.add([
    divider,
    scene.add.text(72, 310, t('str.exportHdr'), {
      fontFamily: UI_FONT, fontSize: '12px', fontStyle: 'bold', color: '#f5d27a',
    }),
  ]);

  const computeExportForIdx = (idx: number): string => {
    const save = campaign.getSave();
    const preset = save.armies?.[idx];
    if (!preset) return '';
    return encodeArmyString(preset, preset.units ?? save.units, getArmyMaxPoints(idx) as 500 | 1000, save.playerName ?? 'Commander');
  };

  const exportField = mountCanvasTextInput(scene, {
    x: 400, y: 404, width: 656, height: 64, multiline: true, readonly: true,
    value: computeExportForIdx(exportArmyIdx),
  });

  const eBtns: MedievalBtn[] = [];
  for (let i = 0; i < ARMY_PRESET_COUNT; i += 1) {
    const b = createMedievalButton(scene, 118 + i * 102, 348, 94, 24, `${t('pvp.armyTab', { idx: i + 1 })} (${getArmyMaxPoints(i)}p)`, () => {
      exportArmyIdx = i;
      eBtns.forEach((btn, idx) => btn.setActive(idx === i));
      exportField.setValue(computeExportForIdx(i));
    }, { fontSize: '9.5px' });
    b.setActive(i === exportArmyIdx);
    eBtns.push(b);
    overlay.add(b.container);
  }

  const copyMsg = scene.add.text(280, 468, '', { fontFamily: UI_FONT, fontSize: '11px', color: '#9cf0a8' }).setOrigin(0, 0.5);
  const copyBtn = createMedievalButton(scene, 162, 468, 176, 30, t('str.copyBtn'), () => {
    const val = exportField.getValue();
    void navigator.clipboard?.writeText(val).catch(() => undefined);
    copyMsg.setText(t('str.copied'));
  }, { bg: 0x3b4d2b, hover: 0x4f6939, fontSize: '11px' });

  const closeModal = () => {
    importField.destroy();
    exportField.destroy();
    overlay.destroy(true);
  };
  const closeBtn = createMedievalButton(scene, 646, 468, 116, 30, t('common.close'), closeModal, {
    bg: 0x5c2622, hover: 0x7d3530, fontSize: '11px',
  });
  overlay.add([copyMsg, copyBtn.container, closeBtn.container]);
}
