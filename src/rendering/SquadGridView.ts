import Phaser from 'phaser';
import { t } from '../i18n';
import type { CampaignSaveV2 } from '../shared/types';
import { getSquadUsedCases, MAX_CASES_PER_SQUAD, SQUAD_COLS, SQUAD_ROWS } from '../simulation/economy/ArmyBuilder';
import {
  canPlaceInPresetSquad,
  findPlacementAtCell,
  getActiveArmy,
  getFootprintCells,
  isSquadActiveInArmy,
} from '../simulation/economy/SquadGridPlacer';
import { computeUnitStats } from '../simulation/units/EquipmentStats';
import { createFlagBadge } from './FlagRenderer';
import { createMedievalButton, drawPanel } from './MedievalUi';
import { ensurePaperDollTexture, paperDollScale } from './PaperDollRenderer';
import { UI_FONT } from './SwfAssetCatalog';
import { fitTextToWidth, UI_THEME } from './UiTheme';

const CELL_W = 24;
const CELL_H = 32;
const GRID_TOP = 314;

export interface SquadGridCallbacks {
  onCellPointerDown: (sqIdx: number, col: 0 | 1 | 2, row: number, p: Phaser.Input.Pointer) => void;
  onCellPointerUp: (sqIdx: number, col: 0 | 1 | 2, row: number, p: Phaser.Input.Pointer) => void;
  onCellHover: (sqIdx: number, col: 0 | 1 | 2, row: number) => void;
  onCellOut: () => void;
  onCycleSpeed: (sqIdx: number) => void;
  onSelectSquad: (sqIdx: number) => void;
  onOpenRename: () => void;
}

export function getSquadCenterX(visualCol: number): number {
  return 152 + visualCol * 107;
}

export function renderSquadGridsCenter(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  params: {
    save: CampaignSaveV2;
    selectedSquadIndex: number;
    selectedUnitId: string | null;
    flashTarget: { scope: 'squad' | 'army'; squadIndex: number; color: number } | null;
    callbacks: SquadGridCallbacks;
  },
): Phaser.GameObjects.Graphics {
  const { save, selectedSquadIndex, selectedUnitId, flashTarget, callbacks } = params;
  const armyIdx = save.activeArmyIndex ?? 0;
  const preset = getActiveArmy(save);

  const mainPanel = drawPanel(scene, 366, 396, 560, 358, {
    fill: UI_THEME.bgPanel,
    border: UI_THEME.borderSlate,
    radius: 10,
  });
  const flagBadge = createFlagBadge(scene, 114, 240, 22, save.flag, () => scene.scene.start('FlagScene'));
  const nameTxt = scene.add
    .text(142, 240, t('army.formationHeader', { name: preset.name.toUpperCase() }), {
      fontFamily: UI_FONT,
      fontSize: '12px',
      fontStyle: 'bold',
      color: UI_THEME.goldText,
      stroke: '#0a0c0f',
      strokeThickness: 2.5,
    })
    .setOrigin(0, 0.5);
  fitTextToWidth(nameTxt, 340);

  const renameBtn = createMedievalButton(scene, 578, 240, 108, 28, t('army.renameBtn'), callbacks.onOpenRename, {
    variant: 'secondary',
    fontSize: '10.5px',
  });
  container.add([mainPanel, flagBadge, nameTxt, renameBtn.container]);

  [4, 3, 2, 1, 0].forEach((sqIdx, visualCol) => {
    const cx = getSquadCenterX(visualCol);
    const active = isSquadActiveInArmy(armyIdx, sqIdx);
    const isSel = sqIdx === selectedSquadIndex && active;
    const used = getSquadUsedCases(save.units, sqIdx, undefined, save);
    const speed = preset.squadSpeeds[sqIdx] ?? 'SLOW';

    const colPanel = drawPanel(scene, cx, 412, 100, 294, {
      fill: !active ? 0x11141a : isSel ? 0x222630 : UI_THEME.bgCard,
      border: !active ? 0x252a33 : isSel ? UI_THEME.borderGoldBright : UI_THEME.borderSlate,
      alpha: active ? 0.96 : 0.55,
      radius: 7,
    });
    if (active) {
      const colHit = scene.add.rectangle(cx, 288, 100, 38, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
      colHit.on('pointerdown', () => callbacks.onSelectSquad(sqIdx));
      container.add(colHit);
    }

    const sqTitle = sqIdx === 0 ? t('army.sqFront') : sqIdx === 4 ? t('army.sqRear') : t('army.sqNth', { idx: sqIdx + 1 });
    const hdr = scene.add
      .text(cx, 282, sqTitle, {
        fontFamily: UI_FONT,
        fontSize: '10px',
        fontStyle: 'bold',
        color: !active ? UI_THEME.textDim : sqIdx === 0 ? UI_THEME.goldText : UI_THEME.textPrimary,
      })
      .setOrigin(0.5);
    fitTextToWidth(hdr, 90);

    const sub = scene.add
      .text(cx, 298, active ? t('army.casesUsed', { used, max: MAX_CASES_PER_SQUAD }) : t('army.locked500'), {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: !active ? '#9e6b62' : used >= MAX_CASES_PER_SQUAD ? '#ff988c' : '#9cf0a8',
      })
      .setOrigin(0.5);

    container.add([colPanel, hdr, sub]);
    if (!active) return;

    const gridLeft = cx - (SQUAD_COLS * CELL_W) / 2;
    const gridGfx = scene.add.graphics();
    for (let c = 0; c < SQUAD_COLS; c += 1) {
      for (let r = 0; r < SQUAD_ROWS; r += 1) {
        const rx = gridLeft + c * CELL_W;
        const ry = GRID_TOP + r * CELL_H;
        const hit = findPlacementAtCell(save.units, preset.squads[sqIdx], c, r);
        const cellFill = hit
          ? hit.unit.id === selectedUnitId ? 0x524222 : 0x2f3644
          : 0x12151c;
        const cellBorder = hit && hit.unit.id === selectedUnitId ? UI_THEME.borderGold : 0x2e3542;
        gridGfx.fillStyle(cellFill, 0.96);
        gridGfx.fillRect(rx + 1, ry + 1, CELL_W - 2, CELL_H - 2);
        gridGfx.lineStyle(1, cellBorder, 0.9);
        gridGfx.strokeRect(rx + 1, ry + 1, CELL_W - 2, CELL_H - 2);
      }
    }
    container.add(gridGfx);

    const sorted = [...preset.squads[sqIdx]].sort((a, b) => a.row * 10 + a.col - (b.row * 10 + b.col));
    for (const p of sorted) {
      const unit = save.units.find((u) => u.id === p.unitId);
      if (!unit) continue;
      const st = computeUnitStats(unit.loadout);
      const ux = gridLeft + (p.col - (st.caseWidth - 1) + st.caseWidth * 0.5) * CELL_W;
      const uy = GRID_TOP + (p.row + st.caseHeight * 0.68) * CELL_H;
      const spr = scene.add
        .image(ux, uy, '__DEFAULT')
        .setOrigin(0.5, 0.78)
        .setScale(paperDollScale(st.caseHeight >= 3 ? 0.76 : st.caseWidth > 1 ? 0.68 : 0.58));
      spr.setTexture(
        ensurePaperDollTexture(scene, unit.loadout, 'idle', 0, (readyKey) => {
          if (spr.active) spr.setTexture(readyKey);
        }),
      );
      if (unit.id === selectedUnitId) spr.setTint(0xfff0ad);
      if (flashTarget && (flashTarget.scope === 'army' || flashTarget.squadIndex === sqIdx)) {
        spr.setTintFill(flashTarget.color);
        scene.tweens.add({
          targets: spr,
          alpha: { from: 0.45, to: 1 },
          duration: 340,
          onComplete: () => {
            if (spr.active) {
              spr.clearTint();
              if (unit.id === selectedUnitId) spr.setTint(0xfff0ad);
            }
          },
        });
      }
      container.add(spr);
    }

    for (let c = 0; c < SQUAD_COLS; c += 1) {
      for (let r = 0; r < SQUAD_ROWS; r += 1) {
        const colTyped = c as 0 | 1 | 2;
        const hitZone = scene.add
          .rectangle(gridLeft + (c + 0.5) * CELL_W, GRID_TOP + (r + 0.5) * CELL_H, CELL_W, CELL_H, 0xffffff, 0.001)
          .setInteractive({ useHandCursor: true });
        hitZone.on('pointerover', () => callbacks.onCellHover(sqIdx, colTyped, r));
        hitZone.on('pointerout', () => callbacks.onCellOut());
        hitZone.on('pointerdown', (ptr: Phaser.Input.Pointer) => callbacks.onCellPointerDown(sqIdx, colTyped, r, ptr));
        hitZone.on('pointerup', (ptr: Phaser.Input.Pointer) => callbacks.onCellPointerUp(sqIdx, colTyped, r, ptr));
        container.add(hitZone);
      }
    }

    const speedColor = speed === 'HOLD' ? '#9fd1ff' : speed === 'FAST' ? '#ffb3a6' : '#ffe49c';
    const speedBtn = createMedievalButton(scene, cx, 536, 88, 28, t(`speed.${speed}`), () => callbacks.onCycleSpeed(sqIdx), {
      variant: 'secondary',
      fontSize: '10px',
      textColor: speedColor,
    });
    container.add(speedBtn.container);
  });

  const hoverOverlay = scene.add.graphics().setDepth(650);
  container.add(hoverOverlay);
  return hoverOverlay;
}

export function drawSquadFootprintHighlight(
  overlay: Phaser.GameObjects.Graphics,
  save: CampaignSaveV2,
  hoverCell: { sqIdx: number; col: 0 | 1 | 2; row: number } | null,
  heldUnitId: string | null,
): void {
  overlay.clear();
  if (!hoverCell || !heldUnitId) return;
  const unit = save.units.find((u) => u.id === heldUnitId);
  if (!unit) return;
  const st = computeUnitStats(unit.loadout);
  const check = canPlaceInPresetSquad(
    save,
    getActiveArmy(save),
    save.activeArmyIndex ?? 0,
    hoverCell.sqIdx,
    heldUnitId,
    hoverCell.col,
    hoverCell.row,
    st.caseWidth,
    st.caseHeight,
  );
  const fp = getFootprintCells(hoverCell.col, hoverCell.row, st.caseWidth, st.caseHeight);
  const visualCol = [4, 3, 2, 1, 0].indexOf(hoverCell.sqIdx);
  if (visualCol < 0) return;
  const gridLeft = getSquadCenterX(visualCol) - (SQUAD_COLS * CELL_W) / 2;

  const color = check.ok ? 0x39d962 : 0xe8453c;
  for (const cell of fp.cells) {
    overlay.fillStyle(color, 0.45);
    overlay.fillRect(gridLeft + cell.col * CELL_W + 1, GRID_TOP + cell.row * CELL_H + 1, CELL_W - 2, CELL_H - 2);
    overlay.lineStyle(1.5, check.ok ? 0xa5ffba : 0xff9d96, 0.95);
    overlay.strokeRect(gridLeft + cell.col * CELL_W + 1, GRID_TOP + cell.row * CELL_H + 1, CELL_W - 2, CELL_H - 2);
  }
}
