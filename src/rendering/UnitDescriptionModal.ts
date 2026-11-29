import Phaser from 'phaser';
import { t } from '../i18n';
import { formatAuraLabel, formatSpellLabel, getItemName } from '../i18n/itemFormatter';
import { ALL_DAMAGE_TYPES, type RoundSnapshot, type UnitLoadout } from '../shared/types';
import { computeUnitStats, getEquippedItems } from '../simulation/units/EquipmentStats';
import { createItemTile } from './EquipmentIcon';
import { createMedievalButton, drawParchmentPanel } from './MedievalUi';
import { ensurePaperDollTexture, paperDollScale } from './PaperDollRenderer';
import { UI_FONT } from './SwfAssetCatalog';
import { computePhysicalViewport } from './ViewportManager';

export function openUnitDescriptionModal(
  scene: Phaser.Scene,
  params: {
    name: string;
    loadout: UnitLoadout;
    curDef?: number;
    maxDef?: number;
    actualChargeSec?: number;
    onClose?: () => void;
  },
): void {
  const { name, loadout, curDef, maxDef, actualChargeSec, onClose } = params;
  const st = computeUnitStats(loadout);
  const shownMaxDef = maxDef ?? st.maxDef;
  const shownCurDef = curDef ?? shownMaxDef;

  const vp = computePhysicalViewport();
  const overlay = scene.add.container(0, 0).setDepth(850);
  const dim = scene.add
    .rectangle(400, 300, Math.max(800, vp.worldW + 24), Math.max(600, vp.worldH + 24), 0x070504, 0.76)
    .setInteractive();
  const box = drawParchmentPanel(scene, 400, 300, 560, 410, 0x201712, 0xd4aa59, 0.99);
  overlay.add([dim, box]);

  overlay.add(
    scene.add
      .text(400, 118, `${t('unitinfo.title')}  •  ${name}`, {
        fontFamily: UI_FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffe07d',
      })
      .setOrigin(0.5),
  );

  // Left portrait & core stats
  overlay.add(drawParchmentPanel(scene, 212, 232, 160, 168, 0x16100d, 0x7d623b, 0.94));
  const texKey = ensurePaperDollTexture(scene, loadout, 'idle', 0);
  const doll = scene.add
    .image(212, 240, texKey)
    .setOrigin(0.5, 0.8)
    .setScale(paperDollScale(st.caseWidth > 1 ? 0.92 : 0.85));
  overlay.add(doll);

  overlay.add(
    scene.add
      .text(212, 272, t('unitinfo.def', { cur: Math.round(shownCurDef), max: Math.round(shownMaxDef) }), {
        fontFamily: 'monospace',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#9cf0a8',
      })
      .setOrigin(0.5),
  );
  overlay.add(
    scene.add
      .text(
        212,
        294,
        t('unitinfo.costSize', { cost: st.pointValue, w: st.caseWidth, h: st.caseHeight, race: st.race }),
        { fontFamily: UI_FONT, fontSize: '9.5px', color: '#dfd2bc', align: 'center', wordWrap: { width: 152 } },
      )
      .setOrigin(0.5, 0),
  );

  const cd = actualChargeSec ?? (st.isCaster ? st.castingTimeSec : st.reloadTimeSec);
  overlay.add(
    scene.add
      .text(480, 152, t('unitinfo.rangeReload', { rng: st.rangeCases, cd }), {
        fontFamily: UI_FONT,
        fontSize: '10.5px',
        fontStyle: 'bold',
        color: '#ffe8b0',
      })
      .setOrigin(0.5, 0),
  );

  const atkParts = ALL_DAMAGE_TYPES.filter((dt) => (st.attacks[dt] ?? 0) > 0).map(
    (dt) => `${dt.toUpperCase()}: +${st.attacks[dt]}`,
  );
  const resParts = ALL_DAMAGE_TYPES.filter((dt) => (st.resists[dt] ?? 0) !== 0).map(
    (dt) => `${dt.toUpperCase()}: ${(st.resists[dt] ?? 0) > 0 ? '+' : ''}${st.resists[dt]}`,
  );

  const effParts: string[] = [];
  if (st.spell) effParts.push(formatSpellLabel(st.spell, actualChargeSec ?? st.castingTimeSec));
  for (const a of st.auras) effParts.push(formatAuraLabel(a));
  if (st.pierceBehindCases > 0) effParts.push(`Pierce +${st.pierceBehindCases} behind`);
  if (st.regenDefPer10Sec > 0) effParts.push(t('creator.regen10Sec', { def: st.regenDefPer10Sec }));
  if (st.onKillDefBonus > 0) effParts.push(`+${st.onKillDefBonus} DEF on kill`);
  if (st.onKillSquadDefBonus > 0) effParts.push(`+${st.onKillSquadDefBonus} Squad DEF on kill`);
  if (st.splashCols > 1 || st.splashRows > 1) effParts.push(`Splash ${st.splashCols}×${st.splashRows}`);
  if (st.timedSelfDestructSec > 0) effParts.push(`Self-destruct ${st.timedSelfDestructSec}s`);

  const detailsBody = [
    `${t('unitinfo.attacks')}: ${atkParts.length > 0 ? atkParts.join(', ') : t('unitinfo.none')}`,
    `${t('unitinfo.resists')}: ${resParts.length > 0 ? resParts.join(', ') : t('unitinfo.none')}`,
    `${t('unitinfo.effects')}: ${effParts.length > 0 ? effParts.join(' • ') : t('unitinfo.none')}`,
  ].join('\n\n');

  overlay.add(drawParchmentPanel(scene, 480, 268, 344, 196, 0x16100d, 0x7d623b, 0.94));
  overlay.add(
    scene.add
      .text(320, 180, detailsBody, {
        fontFamily: UI_FONT,
        fontSize: '10px',
        color: '#e8dbc5',
        lineSpacing: 4,
        wordWrap: { width: 320 },
      })
      .setOrigin(0, 0),
  );

  // Equipped gear strip
  overlay.add(drawParchmentPanel(scene, 400, 408, 512, 64, 0x16100d, 0x7d623b, 0.94));
  overlay.add(
    scene.add.text(154, 384, t('unitinfo.gear'), {
      fontFamily: UI_FONT,
      fontSize: '9.5px',
      fontStyle: 'bold',
      color: '#f5d27a',
    }),
  );
  const equipped = getEquippedItems(loadout);
  equipped.forEach((def, idx) => {
    const gx = 192 + idx * 96;
    overlay.add(createItemTile(scene, { x: gx, y: 416, size: 28, item: def }));
    overlay.add(
      scene.add
        .text(gx + 16, 416, getItemName(def), {
          fontFamily: UI_FONT,
          fontSize: '8px',
          color: '#d4c6af',
          wordWrap: { width: 64 },
        })
        .setOrigin(0, 0.5),
    );
  });

  const closeBtn = createMedievalButton(
    scene,
    400,
    470,
    140,
    34,
    t('unitinfo.close'),
    () => {
      overlay.destroy(true);
      onClose?.();
    },
    { bg: 0x4a3425, hover: 0x664834, fontSize: '12px' },
  );
  overlay.add(closeBtn.container);
}

export function tryInspectBattleActorAt(
  scene: Phaser.Scene,
  snap: RoundSnapshot,
  wx: number,
  wy: number,
  onOpen: () => void,
  onClose: () => void,
): boolean {
  const hit = snap.actors.find(
    (a) => a.alive && Math.abs(a.x - wx) <= 20 * a.caseWidth && Math.abs(a.y - 14 - wy) <= 26 * a.caseHeight,
  );
  if (!hit) return false;
  onOpen();
  openUnitDescriptionModal(scene, {
    name: hit.team === 'player' ? 'Ally Unit' : 'Enemy Unit',
    loadout: hit.loadout,
    curDef: hit.def,
    maxDef: hit.maxDef,
    actualChargeSec: hit.maxChargeTurns,
    onClose,
  });
  return true;
}
