import Phaser from 'phaser';
import { t } from '../i18n';
import { formatAuraLabel, formatSpellLabel } from '../i18n/itemFormatter';
import type { CampaignSaveV2, SquadUnitEntry } from '../shared/types';
import {
  ARMY_PRESET_COUNT,
  computeUnitPointCost,
  getActiveArmy,
  getArmyMaxPoints,
  getAvailableUnitCount,
  getRemainingArmyPoints,
  isArmySlotUnlocked,
} from '../simulation/economy/SquadGridPlacer';
import { computeUnitStats } from '../simulation/units/EquipmentStats';
import { createMedievalButton, drawPanel } from './MedievalUi';
import { UI_FONT } from './SwfAssetCatalog';
import { fitTextToWidth, UI_THEME } from './UiTheme';
import { openUnitDescriptionModal } from './UnitDescriptionModal';
import { computePhysicalViewport } from './ViewportManager';

function getPresetSuggestions(): string[] {
  return [
    t('army.presetName1'),
    t('army.presetName2'),
    t('army.presetName3'),
    t('army.presetName4'),
    t('army.presetName5'),
  ];
}

export interface ArmySidebarsCallbacks {
  onSelectArmyPreset: (armyIndex: number) => void;
  onFillSquadColumn: () => void;
  onSaveArmy: () => void;
  onResetArmy: () => void;
}

export function renderArmySidebars(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  params: {
    save: CampaignSaveV2;
    inspectedUnit: SquadUnitEntry | undefined;
    selectedSquadIndex: number;
    hasUnsavedChanges: boolean;
    callbacks: ArmySidebarsCallbacks;
  },
): void {
  const { save, inspectedUnit, selectedSquadIndex, hasUnsavedChanges, callbacks } = params;
  const activeIdx = save.activeArmyIndex ?? 0;

  for (let idx = 0; idx < ARMY_PRESET_COUNT; idx += 1) {
    const cy = 286 + idx * 54;
    const unlocked = isArmySlotUnlocked(save, idx);
    const isAct = unlocked && idx === activeIdx;
    const preset = save.armies?.[idx];
    const count = preset ? preset.squads.reduce((s, sq) => s + sq.length, 0) : 0;
    const label = unlocked ? `#${idx + 1}\n${getArmyMaxPoints(idx)}p · ${count}` : `#${idx + 1} 🔒`;
    const btn = createMedievalButton(
      scene,
      48,
      cy,
      64,
      44,
      label,
      () => callbacks.onSelectArmyPreset(idx),
      { variant: 'tab', fontSize: '9px', disabled: !unlocked },
    );
    btn.setActive(isAct);
    container.add(btn.container);
  }

  const remPts = getRemainingArmyPoints(save);
  const maxPts = getArmyMaxPoints(activeIdx);
  const usedPts = Math.max(0, maxPts - remPts);
  const totalSoldiers = getActiveArmy(save).squads.reduce((acc, sq) => acc + sq.length, 0);

  const ptsBox = drawPanel(scene, 720, 250, 136, 64, {
    fill: UI_THEME.bgPanel,
    border: UI_THEME.borderGold,
    radius: 8,
  });
  const ptsHdr = scene.add
    .text(720, 229, t('army.pointsTitle'), {
      fontFamily: UI_FONT,
      fontSize: '9.5px',
      fontStyle: 'bold',
      color: UI_THEME.goldText,
    })
    .setOrigin(0.5);
  const ptsVal = scene.add
    .text(720, 249, `${usedPts} / ${maxPts}`, {
      fontFamily: 'monospace',
      fontSize: '14px',
      fontStyle: 'bold',
      color: remPts < 50 ? '#ff8e7a' : '#9cf0a8',
    })
    .setOrigin(0.5);
  const countTxt = scene.add
    .text(720, 268, t('army.onFieldCount', { count: totalSoldiers }), {
      fontFamily: UI_FONT,
      fontSize: '9px',
      color: UI_THEME.textMuted,
    })
    .setOrigin(0.5);
  container.add([ptsBox, ptsHdr, ptsVal, countTxt]);

  const infoBox = drawPanel(scene, 720, 374, 136, 166, {
    fill: UI_THEME.bgPanel,
    border: UI_THEME.borderSlate,
    radius: 8,
  });
  container.add(infoBox);

  if (inspectedUnit) {
    const st = computeUnitStats(inspectedUnit.loadout);
    const atkSum = Object.values(st.attacks).reduce((a, b) => a + b, 0);
    const cost = computeUnitPointCost(inspectedUnit.loadout);
    const avail = getAvailableUnitCount(save, inspectedUnit.id);
    const roleTxt = st.spell
      ? formatSpellLabel(st.spell, st.castingTimeSec)
      : st.auras[0]
        ? formatAuraLabel(st.auras[0])
        : st.isArtillery
          ? t('army.roleArtillery')
          : st.isRanged
            ? t('army.roleRanged')
            : t('army.roleMelee');

    const uName = scene.add.text(720, 300, inspectedUnit.name, {
      fontFamily: UI_FONT,
      fontSize: '10.5px',
      fontStyle: 'bold',
      color: UI_THEME.goldText,
      align: 'center',
    }).setOrigin(0.5, 0);
    fitTextToWidth(uName, 122);

    const uStats = scene.add.text(660, 320, t('army.unitStats', {
      cost, w: st.caseWidth, h: st.caseHeight, avail, def: st.maxDef, atk: atkSum, rng: st.rangeCases, role: roleTxt,
    }), { fontFamily: UI_FONT, fontSize: '9px', color: UI_THEME.textPrimary, lineSpacing: 2, wordWrap: { width: 120 } });

    const fillColBtn = createMedievalButton(
      scene, 720, 416, 120, 22, t('army.fillSquad', { sq: selectedSquadIndex + 1 }),
      callbacks.onFillSquadColumn, { variant: 'success', fontSize: '9px', disabled: avail <= 0 },
    );
    const detailsBtn = createMedievalButton(
      scene, 720, 442, 120, 20, t('unitinfo.btn'),
      () => openUnitDescriptionModal(scene, { name: inspectedUnit.name, loadout: inspectedUnit.loadout }),
      { variant: 'secondary', fontSize: '8.5px' },
    );
    container.add([uName, uStats, fillColBtn.container, detailsBtn.container]);
  } else {
    const idleHint = scene.add
      .text(720, 374, t('army.inspectHint'), {
        fontFamily: UI_FONT,
        fontSize: '9.5px',
        color: UI_THEME.textMuted,
        align: 'center',
        wordWrap: { width: 118 },
      })
      .setOrigin(0.5);
    container.add(idleHint);
  }

  const saveBtn = createMedievalButton(
    scene, 720, 492, 136, 44,
    hasUnsavedChanges ? t('army.saveBtnDirty') : t('army.saveBtnClean'),
    callbacks.onSaveArmy,
    { variant: hasUnsavedChanges ? 'primary' : 'success', fontSize: '10.5px' },
  );
  saveBtn.setActive(hasUnsavedChanges);

  const resetBtn = createMedievalButton(
    scene, 720, 542, 136, 34, t('army.resetBtn'), callbacks.onResetArmy,
    { variant: 'danger', fontSize: '10px', disabled: totalSoldiers === 0 },
  );

  container.add([saveBtn.container, resetBtn.container]);
}

export function openRenameArmyModal(
  scene: Phaser.Scene,
  currentName: string,
  onConfirm: (nextName: string) => void,
): void {
  const suggestions = getPresetSuggestions();
  const idx = suggestions.indexOf(currentName);
  let draft = suggestions[(idx + 1) % suggestions.length];
  const overlay = scene.add.container(0, 0).setDepth(780);
  const vp = computePhysicalViewport();
  const dim = scene.add
    .rectangle(400, 300, Math.max(800, vp.worldW + 24), Math.max(600, vp.worldH + 24), 0x07090c, 0.72)
    .setInteractive();
  const box = drawPanel(scene, 400, 300, 360, 176, {
    fill: UI_THEME.bgPanel,
    border: UI_THEME.borderGold,
    radius: 10,
    rivets: true,
  });
  const title = scene.add
    .text(400, 236, t('army.renameTitle'), { fontFamily: UI_FONT, fontSize: '14px', fontStyle: 'bold', color: UI_THEME.goldText })
    .setOrigin(0.5);
  const valTxt = scene.add
    .text(400, 280, draft, { fontFamily: UI_FONT, fontSize: '15px', fontStyle: 'bold', color: '#9cf0a8' })
    .setOrigin(0.5);
  const cycleBtn = createMedievalButton(
    scene, 400, 316, 168, 28, t('army.renameCycle'),
    () => {
      draft = suggestions[(suggestions.indexOf(draft) + 1) % suggestions.length];
      valTxt.setText(draft);
    },
    { variant: 'secondary', fontSize: '10.5px' },
  );
  const okBtn = createMedievalButton(
    scene, 336, 358, 108, 32, t('army.renameOk'),
    () => { overlay.destroy(true); onConfirm(draft); },
    { variant: 'success', fontSize: '11px' },
  );
  const cancelBtn = createMedievalButton(
    scene, 464, 358, 108, 32, t('army.renameCancel'),
    () => overlay.destroy(true),
    { variant: 'danger', fontSize: '11px' },
  );
  overlay.add([dim, box, title, valTxt, cycleBtn.container, okBtn.container, cancelBtn.container]);
}
