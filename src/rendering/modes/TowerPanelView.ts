import Phaser from 'phaser';
import { getTowerFloorPointCap } from '../../data/tower.data';
import { t } from '../../i18n';
import type { OpponentArmySpec } from '../../shared/types';
import type { CampaignManager } from '../../simulation/economy/CampaignManager';
import { isArmySlotUnlocked } from '../../simulation/economy/SquadGridPlacer';
import { ensureTowerState, getTowerFloorOpponent, getTowerUnlockedFloor } from '../../simulation/economy/TowerManager';
import { createFlagBadge } from '../FlagRenderer';
import { createMedievalButton, drawParchmentPanel, type MedievalBtn } from '../MedievalUi';
import { UI_FONT } from '../SwfAssetCatalog';

const FLOORS_PER_PAGE = 5;

export function renderTowerPanel(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  campaign: CampaignManager,
  selectedArmyIdx: number,
  page: number,
  callbacks: {
    onSelectArmy: (idx: number) => void;
    onPageChange: (nextPage: number) => void;
    onBack: () => void;
    onFightFloor: (floor: number, armyIdx: number, opp: OpponentArmySpec) => void;
  },
): void {
  const cx = 267;
  const save = campaign.getSave();
  const highestCleared = ensureTowerState(save);
  const unlockedFloor = getTowerUnlockedFloor(save);
  const armyIdx = Math.max(0, Math.min(3, selectedArmyIdx));
  const playerUnitsCount = (save.armies?.[armyIdx]?.squads ?? []).reduce((s, sq) => s + sq.length, 0);

  container.add(drawParchmentPanel(scene, cx, 326, 502, 506, 0x1d1419, 0xd46a8c, 0.94));
  container.add([
    createMedievalButton(scene, 78, 94, 92, 26, t('arena.backMenu'), callbacks.onBack, {
      bg: 0x423020,
      fontSize: '10px',
    }).container,
    scene.add.text(306, 94, t('tower.title'), {
      fontFamily: UI_FONT,
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#ffe07d',
    }).setOrigin(0.5),
  ]);

  const headerBar = drawParchmentPanel(scene, cx, 134, 472, 32, 0x151013, 0x914c64, 0.95);
  container.add([
    headerBar,
    scene.add.text(cx, 134, t('tower.highest', { floor: highestCleared }), {
      fontFamily: UI_FONT,
      fontSize: '11.5px',
      fontStyle: 'bold',
      color: '#f5b8cd',
    }).setOrigin(0.5),
  ]);

  container.add(
    scene.add.text(cx, 165, t('tower.hint'), {
      fontFamily: UI_FONT,
      fontSize: '9.5px',
      color: '#cfc0aa',
      align: 'center',
      wordWrap: { width: 472 },
    }).setOrigin(0.5),
  );

  const safePage = Math.max(0, page);
  const startFloor = safePage * FLOORS_PER_PAGE + 1;
  const endFloor = startFloor + FLOORS_PER_PAGE - 1;

  for (let i = 0; i < FLOORS_PER_PAGE; i += 1) {
    const floor = startFloor + i;
    const sy = 212 + i * 52;
    const opp = getTowerFloorOpponent(floor);
    const cap = getTowerFloorPointCap(floor);
    const rewardPts = opp.totalPoints > 0 ? opp.totalPoints : cap;
    const isCleared = floor <= highestCleared;
    const isCurrent = floor === unlockedFloor;
    const isUnlocked = floor <= unlockedFloor;

    const cardBorder = isCurrent ? 0xf2bf57 : isCleared ? 0x4a8252 : 0x5c4b3a;
    const cardBg = isCurrent ? 0x2b1b24 : isCleared ? 0x1a261d : 0x161114;

    container.add(drawParchmentPanel(scene, cx, sy, 468, 46, cardBg, cardBorder, 0.95));
    container.add(createFlagBadge(scene, 64, sy, 34, opp.flag));
    container.add([
      scene.add.text(92, sy - 9, t('tower.floorTitle', {
        floor,
        owner: opp.ownerName,
        pts: opp.totalPoints,
        cap,
      }), {
        fontFamily: UI_FONT,
        fontSize: '11px',
        fontStyle: 'bold',
        color: isCurrent ? '#ffe6a3' : isCleared ? '#98e6a8' : '#9c8e7c',
      }),
      scene.add.text(92, sy + 7, isCleared
        ? t('tower.rewardClaimed')
        : t('tower.floorReward', {
            gold: rewardPts.toLocaleString(),
            packVal: (rewardPts * 10).toLocaleString(),
          }), {
        fontFamily: UI_FONT,
        fontSize: '9.5px',
        color: isCleared ? '#8fb897' : isUnlocked ? '#e3d5be' : '#7a6d5d',
      }),
    ]);

    if (isUnlocked) {
      const fBtn = createMedievalButton(
        scene,
        444,
        sy,
        84,
        30,
        isCleared ? t('tower.cleared') : t('tower.fight'),
        () => callbacks.onFightFloor(floor, armyIdx, opp),
        {
          bg: isCleared ? 0x2a5738 : 0x7a2f4b,
          hover: isCleared ? 0x3b784e : 0xa13e63,
          fontSize: '10.5px',
          disabled: playerUnitsCount === 0,
        },
      );
      container.add(fBtn.container);
    } else {
      container.add(scene.add.text(448, sy, t('tower.locked'), {
        fontFamily: UI_FONT,
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#7a6d5d',
      }).setOrigin(0.5));
    }
  }

  // Page navigation for infinite tower floors
  const prevBtn = createMedievalButton(scene, 142, 462, 74, 24, '◀', () => callbacks.onPageChange(safePage - 1), {
    bg: 0x3b2c20,
    fontSize: '11px',
    disabled: safePage <= 0,
  });
  const pageLbl = scene.add.text(cx, 462, t('tower.page', { from: startFloor, to: endFloor }), {
    fontFamily: UI_FONT,
    fontSize: '10.5px',
    fontStyle: 'bold',
    color: '#ffe082',
  }).setOrigin(0.5);
  const nextBtn = createMedievalButton(scene, 392, 462, 74, 24, '▶', () => callbacks.onPageChange(safePage + 1), {
    bg: 0x3b2c20,
    fontSize: '11px',
  });
  container.add([prevBtn.container, pageLbl, nextBtn.container]);

  // Bottom Army 1..4 selector (uncapped player army)
  container.add(scene.add.text(36, 492, t('tower.pickArmy'), {
    fontFamily: UI_FONT,
    fontSize: '10.5px',
    color: '#dfd2bc',
  }));
  const aBtns: MedievalBtn[] = [];
  for (let i = 0; i < 4; i += 1) {
    const unlocked = isArmySlotUnlocked(save, i);
    const active = i === armyIdx;
    const btn = createMedievalButton(
      scene,
      62 + i * 74,
      528,
      66,
      28,
      t('pvp.armyTab', { idx: i + 1 }),
      () => callbacks.onSelectArmy(i),
      {
        bg: active ? 0x855c24 : 0x342922,
        hover: active ? 0xa1702e : 0x4a3b31,
        fontSize: '10px',
        disabled: !unlocked,
      },
    );
    aBtns.push(btn);
    container.add(btn.container);
  }
}
