import Phaser from 'phaser';
import { getEquipment } from '../data/itemsExtra.data';
import { t } from '../i18n';
import { formatAuraLabel, formatOnAttackLabel, formatSpellLabel, getItemName } from '../i18n/itemFormatter';
import type { EquipSlot, UnitLoadout } from '../shared/types';
import { computeUnitStats } from '../simulation/units/EquipmentStats';
import { createItemTile } from './EquipmentIcon';
import { createMedievalButton, drawPanel, drawParchmentPanel } from './MedievalUi';
import { ensurePaperDollTexture, paperDollScale } from './PaperDollRenderer';
import { UI_FONT } from './SwfAssetCatalog';
import { renderTenElementIconsTable } from './SwfStageIcons';
import { fitTextToWidth, UI_THEME } from './UiTheme';

export interface CreatorPreviewCallbacks {
  onUnequipSlot: (slot: EquipSlot) => void;
  onUnequipAll: () => void;
  onChangeQuantity: (nextQty: number) => void;
  onSave: (unitName: string) => void;
  onCancel: () => void;
}

export function buildAutoUnitName(loadout: UnitLoadout): string {
  const crt = getEquipment(loadout.creatureId);
  const wpn = getEquipment(loadout.weaponId);
  const spc = getEquipment(loadout.specialId);
  const base = crt ? getItemName(crt) : t('race.human');
  if (crt?.weaponKind === 'artillery') return getItemName(crt);
  if (wpn?.weaponKind === 'artillery') return getItemName(wpn);
  if (crt?.isMythic) return getItemName(crt);
  if (wpn?.weaponKind === 'musket' || wpn?.weaponKind === 'pistol') return t('role.musket', { base });
  if (wpn?.weaponKind === 'staff') return t('role.staff', { base });
  if (wpn?.weaponKind === 'flag') return t('role.flag', { base });
  if (wpn?.weaponKind === 'bow') return t('role.bow', { base });
  if (spc?.mountVisual === 'horse') return t('role.horse', { base });
  if (spc?.mountVisual === 'boar') return t('role.boar', { base });
  if (wpn?.weaponKind === 'spear') return t('role.spear', { base });
  if (wpn?.weaponKind === 'two_hand') return t('role.twoHand', { base });
  if (loadout.shieldId) return t('role.shield', { base });
  return t('role.footman', { base });
}

export function renderUnitCreatorPreview(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  params: {
    loadout: UnitLoadout;
    quantity: number;
    maxQty: number;
    squadIndex: number | null;
    isEditing: boolean;
    animFrame: number;
    callbacks: CreatorPreviewCallbacks;
  },
): Phaser.GameObjects.Image {
  const { loadout, quantity, maxQty, squadIndex, isEditing, animFrame, callbacks } = params;

  // ══════════════════════════════════════════════════════════════
  //  LAYOUT MAP  (world coords, panel spans x=16–376, w=360)
  //  PX=196 = centre-x of left panel
  //
  //  y=60–86   title + unequip-all button
  //  y=86–247  preview box (stageBg 150×160, centre 106,166)
  //            equipment slots right column:
  //              creature: (288,112)   weapon/armor: (252,172)(324,172)
  //              shield/special:       (252,228)(324,228)
  //  y=259–427 info panel (infoPanel w=348 h=168, centre 196,343)
  //              summaryHeader: y=267 (centred)
  //              element table: rows at y=296+row*21, 2 cols ix=52/222
  //              extraTxt: y=408 (centred)
  //  y=440     qtyTxt
  //  y=460     qty buttons  (-1  +1  ×6  TỐI ĐA)
  //  y=478–518 bottom bar (h=40, centre 196,498)
  //              close: (100,498)   save: (264,498)
  // ══════════════════════════════════════════════════════════════
  const PX = 196;

  // ── Outer panel ───────────────────────────────────────────────
  const panel = drawPanel(scene, PX, 300, 360, 476, {
    fill: UI_THEME.bgPanel, border: UI_THEME.borderSlate, radius: 10,
  });

  // ── Title row ─────────────────────────────────────────────────
  const autoName = buildAutoUnitName(loadout);
  const titleTxt = scene.add.text(28, 65, autoName, {
    fontFamily: UI_FONT, fontSize: '13px', fontStyle: 'bold',
    color: UI_THEME.goldText, stroke: '#0a0c0f', strokeThickness: 3,
  });
  fitTextToWidth(titleTxt, 196);
  const unequipAllBtn = createMedievalButton(
    scene, 316, 65, 100, 22, t('creator.unequipAll'), callbacks.onUnequipAll,
    { bg: 0x4f2622, hover: 0x6e3631, fontSize: '9px' },
  );

  // ── Preview box (left column) ─────────────────────────────────
  const PREV_CX = 106;
  const PREV_CY = 166;
  const stageBg = drawParchmentPanel(scene, PREV_CX, PREV_CY, 150, 160,
    UI_THEME.bgCard, UI_THEME.borderGold, 0.96);

  const crtDef = getEquipment(loadout.creatureId);
  const wpnDef = getEquipment(loadout.weaponId);
  const stats  = computeUnitStats(loadout);
  const texKey = ensurePaperDollTexture(scene, loadout, 'idle', animFrame);
  const previewScale = stats.caseHeight >= 3 ? 0.92 : stats.isArtillery ? 1.0 : 1.55;
  const previewImg = scene.add
    .image(PREV_CX, PREV_CY, texKey)
    .setScale(paperDollScale(previewScale))
    .setOrigin(0.5, 0.65);

  // ── Equipment slots (right column) ───────────────────────────
  const lockByCreature = Boolean(crtDef?.locksAllOthers);
  const lockOthers  = lockByCreature || Boolean(wpnDef?.locksAllOthers);
  const lockShield  = lockOthers    || Boolean(wpnDef?.locksShield);

  const slotCreature = createItemTile(scene, {
    x: 288, y: 112, size: 50, item: crtDef, emptyLabel: t('slot.creatureShort'),
  });
  const slotWeapon = createItemTile(scene, {
    x: 252, y: 172, size: 50, item: wpnDef, locked: lockByCreature,
    emptyLabel: t('slot.weapon'),
    onClick: loadout.weaponId && !lockByCreature ? () => callbacks.onUnequipSlot('weapon') : undefined,
  });
  const slotArmor = createItemTile(scene, {
    x: 324, y: 172, size: 50, item: getEquipment(loadout.armorId), locked: lockOthers,
    emptyLabel: t('slot.armor'),
    onClick: loadout.armorId && !lockOthers ? () => callbacks.onUnequipSlot('armor') : undefined,
  });
  const slotShield = createItemTile(scene, {
    x: 252, y: 228, size: 50, item: getEquipment(loadout.shieldId), locked: lockShield,
    emptyLabel: t('slot.shield'),
    onClick: loadout.shieldId && !lockShield ? () => callbacks.onUnequipSlot('shield') : undefined,
  });
  const slotSpecial = createItemTile(scene, {
    x: 324, y: 228, size: 50, item: getEquipment(loadout.specialId), locked: lockOthers,
    emptyLabel: t('slot.special'),
    onClick: loadout.specialId && !lockOthers ? () => callbacks.onUnequipSlot('special') : undefined,
  });

  // ── Info panel (unified box) ──────────────────────────────────
  // centre=(196,343), w=348, h=168 → x=22..370, top=259, bottom=427
  const infoPanel = drawParchmentPanel(scene, PX, 343, 348, 168, 0x16100c, 0x7d633b, 0.95);

  // summary line sits at top of info panel
  const summaryHeader = scene.add
    .text(
      PX,
      267,
      t('creator.summary', {
        def: stats.maxDef, pts: stats.pointValue,
        rng: stats.rangeCases, w: stats.caseWidth, h: stats.caseHeight,
      }) +
        (stats.isCaster   ? t('creator.castSec',   { sec: stats.castingTimeSec   })
        : stats.isRanged  ? t('creator.reloadSec',  { sec: stats.reloadTimeSec   })
        : ''),
      { fontFamily: UI_FONT, fontSize: '11px', fontStyle: 'bold', color: '#9cf0a8' },
    )
    .setOrigin(0.5, 0);
  fitTextToWidth(summaryHeader, 328);

  // extra abilities line
  const extraParts: string[] = [];
  if (stats.spell)                   extraParts.push(formatSpellLabel(stats.spell, stats.castingTimeSec));
  if (stats.auras.length > 0)        extraParts.push(t('creator.auraPrefix', { list: stats.auras.map((a) => formatAuraLabel(a)).join(', ') }));
  if (stats.onAttackTrigger)         extraParts.push(formatOnAttackLabel(stats.onAttackTrigger));
  if (stats.onKillSquadDefBonus > 0) extraParts.push(t('creator.killSqDef',  { def: stats.onKillSquadDefBonus  }));
  if (stats.timedSelfDestructSec > 0)extraParts.push(t('creator.selfDieSec', { sec: stats.timedSelfDestructSec }));
  if (stats.regenDefPer10Sec > 0)    extraParts.push(t('creator.regen10Sec', { def: stats.regenDefPer10Sec     }));
  const extraTxt = scene.add
    .text(PX, 408, extraParts.join(' • ').slice(0, 68), {
      fontFamily: UI_FONT, fontSize: '10px', color: '#8ad8ff',
    })
    .setOrigin(0.5, 0);
  fitTextToWidth(extraTxt, 328);

  // ── Quantity row ──────────────────────────────────────────────
  const qtyTxt = scene.add
    .text(PX, 440, t('creator.qtyLabel', { qty: quantity, max: maxQty }), {
      fontFamily: UI_FONT, fontSize: '11px', fontStyle: 'bold', color: '#ffe082',
    })
    .setOrigin(0.5);

  const mBtn   = createMedievalButton(scene,  66, 460,  58, 26, '- 1',
    () => callbacks.onChangeQuantity(Math.max(1, quantity - 1)), { disabled: quantity <= 1 });
  const pBtn   = createMedievalButton(scene, 138, 460,  58, 26, '+ 1',
    () => callbacks.onChangeQuantity(Math.min(maxQty, quantity + 1)), { disabled: quantity >= maxQty });
  const p6Btn  = createMedievalButton(scene, 216, 460,  70, 26, t('creator.col6'),
    () => callbacks.onChangeQuantity(Math.min(maxQty, 6)), { disabled: maxQty < 1, fontSize: '10px' });
  const maxBtn = createMedievalButton(scene, 300, 460,  70, 26, t('creator.maxBtn'),
    () => callbacks.onChangeQuantity(maxQty), { disabled: maxQty <= 0 || quantity === maxQty, fontSize: '11px' });

  // ── Bottom action bar ─────────────────────────────────────────
  const bottomBar = drawPanel(scene, PX, 497, 348, 44, {
    fill: UI_THEME.bgCard, border: UI_THEME.borderSlate, radius: 8,
  });
  const closeBtn = createMedievalButton(scene, 98, 497, 126, 32, t('creator.closeBtn'), callbacks.onCancel, {
    variant: 'danger', fontSize: '12px',
  });
  const destLabel = squadIndex !== null ? t('creator.destSquad', { sq: squadIndex + 1 }) : t('creator.destPool');
  const saveBtn = createMedievalButton(
    scene, 260, 497, 178, 32,
    isEditing ? t('creator.saveChanges') : t('creator.saveDest', { dest: destLabel }),
    () => callbacks.onSave(autoName),
    { variant: 'success', fontSize: '12px', disabled: maxQty <= 0 },
  );

  container.add([
    panel, infoPanel, stageBg, titleTxt, unequipAllBtn.container, previewImg,
    slotCreature, slotWeapon, slotArmor, slotShield, slotSpecial,
    summaryHeader, extraTxt, qtyTxt,
    mBtn.container, pBtn.container, p6Btn.container, maxBtn.container,
    bottomBar, closeBtn.container, saveBtn.container,
  ]);
  renderTenElementIconsTable(scene, container, stats);

  return previewImg;
}
