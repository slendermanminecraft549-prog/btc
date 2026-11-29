import Phaser from 'phaser';
import { getLang, t } from '../i18n';
import type { CampaignSaveV2, SquadUnitEntry } from '../shared/types';
import { computeUnitPointCost, getAvailableUnitCount } from '../simulation/economy/SquadGridPlacer';
import { computeUnitStats } from '../simulation/units/EquipmentStats';
import { createMedievalButton, drawPanel } from './MedievalUi';
import { ensurePaperDollTexture, paperDollScale } from './PaperDollRenderer';
import { UI_FONT } from './SwfAssetCatalog';
import { fitTextToWidth, UI_THEME } from './UiTheme';
import { computePhysicalViewport } from './ViewportManager';

export const VISIBLE_POOL_SLOTS = 6;

export interface ArmyUnitStripCallbacks {
  onPickUnitFromPool: (unitId: string, pointer: Phaser.Input.Pointer) => void;
  onHoverUnit: (unitId: string | null) => void;
  onScroll: (delta: number) => void;
  onToggleRapidPaint: () => void;
  onNewUnit: () => void;
  onEditUnit: (unit: SquadUnitEntry) => void;
  onDeleteUnit: (unit: SquadUnitEntry | null) => void;
}

export function renderArmyUnitStrip(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  params: {
    save: CampaignSaveV2;
    selectedUnitId: string | null;
    heldUnitId: string | null;
    scrollOffset: number;
    rapidPaint: boolean;
    callbacks: ArmyUnitStripCallbacks;
  },
): void {
  const { save, selectedUnitId, heldUnitId, scrollOffset, rapidPaint, callbacks } = params;

  const strip = drawPanel(scene, 400, 138, 776, 144, {
    fill: UI_THEME.bgPanel,
    border: UI_THEME.borderSlate,
    radius: 10,
  });
  const hdr = scene.add
    .text(26, 86, t('army.stripHeader', { count: save.units.length }).split('—')[0].trim(), {
      fontFamily: UI_FONT,
      fontSize: '12px',
      fontStyle: 'bold',
      color: UI_THEME.goldText,
      stroke: '#0a0c0f',
      strokeThickness: 2.5,
    })
    .setOrigin(0, 0.5);
  fitTextToWidth(hdr, 200);
  container.add([strip, hdr]);

  const selUnit = save.units.find((u) => u.id === selectedUnitId);

  const rapidBtn = createMedievalButton(
    scene,
    302,
    86,
    130,
    26,
    rapidPaint ? t('army.rapidBtnOn') : t('army.rapidBtnOff'),
    callbacks.onToggleRapidPaint,
    { variant: rapidPaint ? 'success' : 'secondary', fontSize: '9.5px' },
  );
  rapidBtn.setActive(rapidPaint);

  const newBtn = createMedievalButton(scene, 434, 86, 118, 28, t('army.newUnit'), callbacks.onNewUnit, {
    variant: 'success',
    fontSize: '10.5px',
  });

  const editBtn = createMedievalButton(
    scene,
    556,
    86,
    112,
    28,
    t('army.editUnit'),
    () => selUnit && callbacks.onEditUnit(selUnit),
    { variant: 'primary', fontSize: '10.5px', disabled: !selUnit },
  );

  const delBtn = createMedievalButton(
    scene,
    674,
    86,
    112,
    28,
    t('army.deleteUnit'),
    () => (selUnit || save.units.length > 0) && callbacks.onDeleteUnit(selUnit ?? null),
    { variant: 'danger', fontSize: '10.5px', disabled: !selUnit && save.units.length === 0 },
  );

  container.add([rapidBtn.container, newBtn.container, editBtn.container, delBtn.container]);

  const maxOffset = Math.max(0, save.units.length - VISIBLE_POOL_SLOTS);
  const prevBtn = createMedievalButton(scene, 30, 154, 26, 56, '◀', () => callbacks.onScroll(-1), {
    variant: 'secondary',
    fontSize: '12px',
    disabled: scrollOffset <= 0,
  });
  const nextBtn = createMedievalButton(scene, 770, 154, 26, 56, '▶', () => callbacks.onScroll(1), {
    variant: 'secondary',
    fontSize: '12px',
    disabled: scrollOffset >= maxOffset,
  });
  container.add([prevBtn.container, nextBtn.container]);

  if (save.units.length === 0) {
    const emptyHint = scene.add
      .text(400, 154, t('army.emptyPool'), {
        fontFamily: UI_FONT,
        fontSize: '12px',
        color: UI_THEME.textMuted,
      })
      .setOrigin(0.5);
    container.add(emptyHint);
    return;
  }

  for (let slot = 0; slot < VISIBLE_POOL_SLOTS; slot += 1) {
    const cx = 105 + slot * 118;
    const cy = 154;
    const unit = save.units[scrollOffset + slot];

    if (!unit) {
      const emptyBox = drawPanel(scene, cx, cy, 110, 82, {
        fill: 0x11141a,
        border: 0x262c36,
        alpha: 0.7,
        radius: 6,
      });
      container.add(emptyBox);
      continue;
    }

    const avail = getAvailableUnitCount(save, unit.id);
    const isSel = unit.id === selectedUnitId;
    const isHeld = unit.id === heldUnitId;
    const st = computeUnitStats(unit.loadout);
    const cost = computeUnitPointCost(unit.loadout);

    const cardBg = scene.add.graphics();
    const fill = isHeld ? 0x3b3119 : isSel ? 0x29241b : UI_THEME.bgCard;
    const border = isHeld || isSel ? UI_THEME.borderGoldBright : avail > 0 ? UI_THEME.borderSlate : 0x2b303a;
    cardBg.fillStyle(fill, 0.98);
    cardBg.fillRoundedRect(cx - 55, cy - 41, 110, 82, 6);
    cardBg.lineStyle(isHeld || isSel ? 1.8 : 1.2, border, 1);
    cardBg.strokeRoundedRect(cx - 55, cy - 41, 110, 82, 6);

    const hit = scene.add.rectangle(cx, cy, 110, 82, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => callbacks.onHoverUnit(unit.id));
    hit.on('pointerout', () => callbacks.onHoverUnit(null));
    hit.on('pointerdown', (p: Phaser.Input.Pointer) => callbacks.onPickUnitFromPool(unit.id, p));

    const spr = scene.add
      .image(cx - 30, cy + 20, '__DEFAULT')
      .setOrigin(0.5, 0.84)
      .setScale(paperDollScale(st.caseWidth > 1 ? 0.52 : 0.62))
      .setAlpha(avail > 0 ? 1 : 0.45);
    spr.setTexture(
      ensurePaperDollTexture(scene, unit.loadout, 'idle', 0, (readyKey) => {
        if (spr.active) spr.setTexture(readyKey);
      }),
    );

    const sizeBadge = scene.add.text(cx - 49, cy - 37, `${st.caseWidth}×${st.caseHeight}`, {
      fontFamily: 'monospace',
      fontSize: '9px',
      color: '#8ad8ff',
    });
    const costBadge = scene.add
      .text(cx + 49, cy - 37, `${cost}p`, {
        fontFamily: 'monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#ffd86b',
      })
      .setOrigin(1, 0);

    const qtyText = scene.add.text(cx + 2, cy - 16, `x${avail}/${unit.quantity}`, {
      fontFamily: 'monospace',
      fontSize: '12px',
      fontStyle: 'bold',
      color: avail > 0 ? '#9cf0a8' : '#ff8c7a',
    });

    const defLbl = getLang() === 'vi' ? 'Thủ' : 'DEF';
    const defText = scene.add.text(cx + 2, cy + 2, `${defLbl} ${st.maxDef}`, {
      fontFamily: 'monospace',
      fontSize: '9.5px',
      color: UI_THEME.textPrimary,
    });

    const nameLabel = scene.add
      .text(cx, cy + 31, unit.name, {
        fontFamily: UI_FONT,
        fontSize: '9px',
        fontStyle: 'bold',
        color: UI_THEME.textPrimary,
        stroke: '#0a0c0f',
        strokeThickness: 2.5,
      })
      .setOrigin(0.5);
    fitTextToWidth(nameLabel, 102);

    container.add([cardBg, hit, spr, sizeBadge, costBadge, qtyText, defText, nameLabel]);
  }
}

export function openConfirmDeleteAllUnitsModal(
  scene: Phaser.Scene,
  count: number,
  onConfirm: () => void,
): void {
  const overlay = scene.add.container(0, 0).setDepth(780);
  const vp = computePhysicalViewport();
  const dim = scene.add
    .rectangle(400, 300, Math.max(800, vp.worldW + 24), Math.max(600, vp.worldH + 24), 0x07090c, 0.72)
    .setInteractive();
  const box = drawPanel(scene, 400, 300, 380, 168, {
    fill: UI_THEME.bgPanel,
    border: UI_THEME.borderGold,
    radius: 10,
    rivets: true,
  });
  const title = scene.add
    .text(400, 244, t('army.deleteAllTitle'), { fontFamily: UI_FONT, fontSize: '14px', fontStyle: 'bold', color: '#ff8c7a' })
    .setOrigin(0.5);
  const msg = scene.add
    .text(400, 286, t('army.deleteAllMsg', { count }), {
      fontFamily: UI_FONT, fontSize: '11.5px', color: UI_THEME.textPrimary, align: 'center', wordWrap: { width: 340 },
    })
    .setOrigin(0.5);
  const okBtn = createMedievalButton(
    scene, 336, 348, 114, 32, t('army.deleteAllOk'),
    () => { overlay.destroy(true); onConfirm(); },
    { variant: 'danger', fontSize: '11px' },
  );
  const cancelBtn = createMedievalButton(
    scene, 464, 348, 114, 32, t('army.renameCancel'),
    () => overlay.destroy(true),
    { variant: 'secondary', fontSize: '11px' },
  );
  overlay.add([dim, box, title, msg, okBtn.container, cancelBtn.container]);
}
