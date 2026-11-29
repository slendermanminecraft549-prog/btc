import Phaser from 'phaser';
import { SURVIVAL_THEMES, type SurvivalModeKind } from '../../data/survival.data';
import { getThemeName, t } from '../../i18n';
import type { BattlefieldTheme, CoopRowPosition, OpponentArmySpec } from '../../shared/types';
import { computePresetTotalPoints } from '../../simulation/economy/ArmyStringCodec';
import type { CampaignManager } from '../../simulation/economy/CampaignManager';
import { ensureFriendsState, getFriendDecodedArmy } from '../../simulation/economy/FriendManager';
import { SaveManager } from '../../simulation/economy/SaveManager';
import { createFlagBadge } from '../FlagRenderer';
import { createMedievalButton, drawParchmentPanel } from '../MedievalUi';
import { UI_FONT } from '../SwfAssetCatalog';

export interface CoopUiState {
  friendIndex: number;
  coopRow: CoopRowPosition;
  survivalMode: SurvivalModeKind;
  theme: BattlefieldTheme;
}

export function renderSurvivalCoopPanel(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  campaign: CampaignManager,
  state: CoopUiState,
  callbacks: {
    onChangeState: (next: Partial<CoopUiState>) => void;
    onBack: () => void;
    onStartCoop: (partner: OpponentArmySpec) => void;
  },
): void {
  const cx = 267;
  const save = campaign.getSave();
  const friends = ensureFriendsState(save);
  const safeIdx = Math.max(0, Math.min(Math.max(0, friends.length - 1), state.friendIndex));
  const army5 = save.armies?.[4];
  const army5Count = army5 ? army5.squads.reduce((s, q) => s + q.length, 0) : 0;
  const army5Pts = army5 ? computePresetTotalPoints(army5, army5.units ?? save.units) : 0;

  container.add(drawParchmentPanel(scene, cx, 326, 502, 506, 0x1d1511, 0x67ad7b, 0.94));
  container.add([
    createMedievalButton(scene, 78, 94, 92, 26, t('arena.backMenu'), callbacks.onBack, {
      bg: 0x423020, fontSize: '10px',
    }).container,
    scene.add.text(298, 94, t('coop.title'), {
      fontFamily: UI_FONT, fontSize: '13.5px', fontStyle: 'bold', color: '#9cf0a8',
    }).setOrigin(0.5),
    scene.add.text(cx, 118, t('coop.subtitle', { best: save.bestCoopSurvivalWave ?? 0 }), {
      fontFamily: UI_FONT, fontSize: '10.5px', color: '#d4c3a9',
    }).setOrigin(0.5),
  ]);

  container.add(
    scene.add.text(38, 138, t('coop.partnerHdr'), {
      fontFamily: UI_FONT, fontSize: '11px', fontStyle: 'bold', color: '#ffe07d',
    }),
  );

  let selectedPartner: OpponentArmySpec | null = null;
  friends.slice(0, 4).forEach((fr, idx) => {
    const ry = 176 + idx * 42;
    const decoded = getFriendDecodedArmy(fr, 500);
    if (idx === safeIdx) selectedPartner = decoded;
    const fCnt = decoded ? decoded.preset.squads.reduce((s, q) => s + q.length, 0) : 0;
    const isSel = idx === safeIdx;
    const rowBg = drawParchmentPanel(scene, cx, ry, 466, 36, isSel ? 0x263f2e : 0x16110e, isSel ? 0x9cf0a8 : 0x5c4b3a, 0.94);
    rowBg.setInteractive({ useHandCursor: true }).on('pointerup', () => callbacks.onChangeState({ friendIndex: idx }));
    container.add([
      rowBg,
      createFlagBadge(scene, 56, ry, 28, fr.flag),
      scene.add.text(80, ry, t('coop.partnerItem', {
        name: fr.name,
        armyName: decoded?.name ?? fr.name,
        pts: decoded?.totalPoints ?? 0,
        count: fCnt,
      }), {
        fontFamily: UI_FONT, fontSize: '11px', fontStyle: isSel ? 'bold' : 'normal', color: isSel ? '#d4ffd9' : '#d6c5ab',
      }).setOrigin(0, 0.5),
    ]);
  });

  // Row Selection & Map Settings
  container.add(
    scene.add.text(38, 344, t('coop.rowHdr'), {
      fontFamily: UI_FONT, fontSize: '11px', fontStyle: 'bold', color: '#ffe07d',
    }),
  );

  const frontBtn = createMedievalButton(scene, 148, 378, 222, 32, t('coop.frontRow'), () => {
    callbacks.onChangeState({ coopRow: 'front' });
  }, { fontSize: '11px' });
  frontBtn.setActive(state.coopRow === 'front');

  const backBtn = createMedievalButton(scene, 386, 378, 222, 32, t('coop.backRow'), () => {
    callbacks.onChangeState({ coopRow: 'back' });
  }, { fontSize: '11px' });
  backBtn.setActive(state.coopRow === 'back');

  const frontOwner = state.coopRow === 'front' ? `${t('coop.you')} (${army5Pts}p)` : (friends[safeIdx]?.name ?? t('coop.ally'));
  const backOwner = state.coopRow === 'front' ? (friends[safeIdx]?.name ?? t('coop.ally')) : `${t('coop.you')} (${army5Pts}p)`;
  container.add([
    frontBtn.container,
    backBtn.container,
    scene.add.text(cx, 412, t('coop.layoutHint', { front: frontOwner, back: backOwner }), {
      fontFamily: UI_FONT, fontSize: '10px', color: '#bce8c4', align: 'center', wordWrap: { width: 468 },
    }).setOrigin(0.5),
  ]);

  // Mode & Map selectors
  const stdBtn = createMedievalButton(scene, 148, 452, 222, 28, t('surv.modeStandard'), () => {
    callbacks.onChangeState({ survivalMode: 'standard20' });
  }, { fontSize: '10px' });
  stdBtn.setActive(state.survivalMode === 'standard20');

  const endBtn = createMedievalButton(scene, 386, 452, 222, 28, t('surv.modeEndless'), () => {
    callbacks.onChangeState({ survivalMode: 'endless' });
  }, { fontSize: '10px' });
  endBtn.setActive(state.survivalMode === 'endless');

  const mapBtn = createMedievalButton(scene, cx, 492, 310, 28, t('surv.mapBtn', { theme: getThemeName(state.theme) }), () => {
    const nextIdx = (SURVIVAL_THEMES.indexOf(state.theme) + 1) % SURVIVAL_THEMES.length;
    callbacks.onChangeState({ theme: SURVIVAL_THEMES[nextIdx] });
  }, { bg: 0x2d241c, fontSize: '10.5px' });
  container.add([stdBtn.container, endBtn.container, mapBtn.container]);

  if (army5Count === 0) {
    container.add(
      scene.add.text(cx, 524, t('coop.army5Empty'), {
        fontFamily: UI_FONT, fontSize: '9.5px', color: '#ff9c8a', align: 'center', wordWrap: { width: 468 },
      }).setOrigin(0.5),
    );
  }

  container.add([
    createMedievalButton(scene, 118, 550, 152, 34, `${t('pvp.editArmy')} (5)`, () => {
      campaign.selectArmyPreset(4);
      SaveManager.save(campaign);
      scene.scene.start('ArmyFormationScene');
    }, { bg: 0x3b2c20, fontSize: '10.5px' }).container,
    createMedievalButton(scene, 344, 550, 260, 38, t('coop.start'), () => {
      if (selectedPartner && army5Count > 0) callbacks.onStartCoop(selectedPartner);
    }, { bg: 0x2e6b34, hover: 0x3f8f47, fontSize: '12px', disabled: army5Count === 0 || !selectedPartner }).container,
  ]);
}
