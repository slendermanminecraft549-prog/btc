import Phaser from 'phaser';
import { getPvpRankTier } from '../../data/ranking.data';
import { t } from '../../i18n';
import type { OpponentArmySpec } from '../../shared/types';
import { gameAudio } from '../AudioManager';
import type { CampaignManager } from '../../simulation/economy/CampaignManager';
import { SaveManager } from '../../simulation/economy/SaveManager';
import {
  computeTournamentStageGold,
  ensureTournamentState,
  refreshTournamentOpponents,
} from '../../simulation/economy/TournamentManager';
import { createFlagBadge } from '../FlagRenderer';
import { isArmySlotUnlocked } from '../../simulation/economy/SquadGridPlacer';
import { createMedievalButton, drawParchmentPanel, type MedievalBtn } from '../MedievalUi';
import { UI_FONT } from '../SwfAssetCatalog';
import { createRankEmblemSprite, createSkullSprite } from './RankEmblemView';

export function renderTournamentPanel(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  campaign: CampaignManager,
  selectedArmyIdx: number,
  callbacks: {
    onSelectArmy: (idx: number) => void;
    onBack: () => void;
    onRefresh: () => void;
    onFightStage: (stage: number, armyIdx: number, opp: OpponentArmySpec) => void;
  },
): void {
  const cx = 267;
  const save = campaign.getSave();
  const tour = ensureTournamentState(save);
  const armyIdx = Math.max(0, Math.min(3, selectedArmyIdx));
  const playerUnitsCount = (save.armies?.[armyIdx]?.squads ?? []).reduce((s, sq) => s + sq.length, 0);
  const stageGold = computeTournamentStageGold(tour.silverSkulls, tour.goldSkulls);

  container.add(drawParchmentPanel(scene, cx, 326, 502, 506, 0x1d1511, 0xd49b4b, 0.94));
  container.add([
    createMedievalButton(scene, 78, 94, 92, 26, t('arena.backMenu'), callbacks.onBack, {
      bg: 0x423020, fontSize: '10px',
    }).container,
    scene.add.text(286, 94, t('tour.title'), {
      fontFamily: UI_FONT, fontSize: '13.5px', fontStyle: 'bold', color: '#ffe07d',
    }).setOrigin(0.5),
    createMedievalButton(scene, 456, 94, 98, 26, t('tour.refresh'), () => {
      campaign.mutate((s) => refreshTournamentOpponents(s));
      SaveManager.save(campaign);
      callbacks.onRefresh();
    }, { bg: 0x3b2c20, fontSize: '9.5px' }).container,
  ]);

  // Skulls header bar (Silver & Gold skulls + rule tooltip)
  const skullBar = drawParchmentPanel(scene, cx, 134, 472, 38, 0x15100c, 0x85663b, 0.95);
  const silverIcon = createSkullSprite(scene, 72, 134, 28, 'silver');
  const goldIcon = createSkullSprite(scene, 248, 134, 28, 'gold');
  container.add([
    skullBar,
    silverIcon,
    scene.add.text(92, 134, t('tour.silverLabel', { n: tour.silverSkulls }), {
      fontFamily: UI_FONT, fontSize: '11.5px', fontStyle: 'bold', color: '#dde5ed',
    }).setOrigin(0, 0.5),
    goldIcon,
    scene.add.text(268, 134, t('tour.goldLabel', { n: tour.goldSkulls }), {
      fontFamily: UI_FONT, fontSize: '11.5px', fontStyle: 'bold', color: '#ffe07d',
    }).setOrigin(0, 0.5),
  ]);

  container.add(
    scene.add.text(cx, 166, t('tour.hint'), {
      fontFamily: UI_FONT, fontSize: '9.5px', color: '#cfc0aa', align: 'center', wordWrap: { width: 472 },
    }).setOrigin(0.5),
  );

  // 5 TournamentSlots (matching SWF TournamentSlot frames 1/2/3)
  tour.slots.forEach((slot, idx) => {
    const sy = 216 + idx * 54;
    const isActive = slot.stage === tour.currentStage;
    const isCleared = slot.stage < tour.currentStage || slot.defeated;
    const tier = getPvpRankTier(slot.targetRank);

    const cardBorder = isActive ? 0xf2bf57 : isCleared ? 0x4a8252 : 0x5c4b3a;
    const cardBg = isActive ? 0x2b1f16 : isCleared ? 0x1a261d : 0x16110e;
    container.add(drawParchmentPanel(scene, cx, sy, 468, 48, cardBg, cardBorder, 0.95));
    container.add(createFlagBadge(scene, 64, sy, 36, slot.opponent.flag));
    container.add(createRankEmblemSprite(scene, 104, sy, 32, slot.targetRank));
    container.add([
      scene.add.text(128, sy - 9, t('tour.slotTitle', { stage: slot.stage, owner: slot.opponent.ownerName, name: slot.opponent.name }), {
        fontFamily: UI_FONT, fontSize: '11px', fontStyle: 'bold', color: isActive ? '#ffe6a3' : isCleared ? '#98e6a8' : '#9c8e7c',
      }),
      scene.add.text(128, sy + 7, `${t(tier.i18nKey)} (${slot.opponent.totalPoints}p)  •  ${t('tour.slotReward', { gold: stageGold })}`, {
        fontFamily: UI_FONT, fontSize: '9.5px', color: isActive ? '#e3d5be' : '#8c7e6c',
      }),
    ]);

    if (isCleared) {
      container.add(scene.add.text(448, sy, t('tour.cleared'), {
        fontFamily: UI_FONT, fontSize: '10.5px', fontStyle: 'bold', color: '#7ee69a',
      }).setOrigin(0.5));
    } else if (isActive) {
      const fBtn = createMedievalButton(
        scene, 444, sy, 84, 30, t('tour.fight'),
        () => callbacks.onFightStage(slot.stage, armyIdx, slot.opponent),
        { bg: 0x326e38, hover: 0x45944d, fontSize: '11px', disabled: playerUnitsCount === 0 },
      );
      container.add(fBtn.container);
    } else {
      container.add(scene.add.text(448, sy, t('tour.locked'), {
        fontFamily: UI_FONT, fontSize: '10px', fontStyle: 'bold', color: '#7a6d5d',
      }).setOrigin(0.5));
    }
  });

  // Bottom Army 1..4 selector
  container.add(scene.add.text(36, 482, t('tour.pickArmy'), {
    fontFamily: UI_FONT, fontSize: '10.5px', color: '#dfd2bc',
  }));
  const aBtns: MedievalBtn[] = [];
  for (let i = 0; i < 4; i += 1) {
    const unlocked = isArmySlotUnlocked(save, i);
    const label = unlocked ? `${t('pvp.armyTab', { idx: i + 1 })}` : `${t('pvp.armyTab', { idx: i + 1 })}`;
    const b = createMedievalButton(scene, 88 + i * 114, 520, 106, 30, label, () => {
      if (unlocked) callbacks.onSelectArmy(i);
    }, { fontSize: '10.5px', disabled: !unlocked });
    b.setActive(unlocked && i === armyIdx);
    aBtns.push(b);
    container.add(b.container);
  }

  if (playerUnitsCount === 0) {
    container.add(
      scene.add.text(cx, 558, t('pvp.emptyWarning'), {
        fontFamily: UI_FONT, fontSize: '10px', color: '#ff9c8a',
      }).setOrigin(0.5),
    );
  }

  // Celebratory Skull Animation on completing 5th Tournament stage
  if (tour.pendingSkullAnim) {
    const skullType = tour.pendingSkullAnim;
    campaign.mutate((s) => {
      if (s.tournament) s.tournament.pendingSkullAnim = null;
    });
    SaveManager.save(campaign);
    gameAudio.playSfx(scene, 'SFX_THUNDERSTORMSTAFF', 0.6);
    const toast = scene.add.text(cx, 134, t(skullType === 'gold' ? 'tour.skullAnimGold' : 'tour.skullAnimSilver'), {
      fontFamily: UI_FONT, fontSize: '13px', fontStyle: 'bold', color: skullType === 'gold' ? '#ffe07d' : '#eef4fc',
      stroke: '#120b08', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(790);
    scene.tweens.add({
      targets: toast, y: 108, alpha: 0, delay: 1600, duration: 700,
      onComplete: () => toast.destroy(),
    });
  }
}
