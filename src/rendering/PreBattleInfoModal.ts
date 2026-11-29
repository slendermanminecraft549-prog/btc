import Phaser from 'phaser';
import { getEquipment } from '../data/itemsExtra.data';
import { getStageText, t } from '../i18n';
import { getItemName } from '../i18n/itemFormatter';
import type { ActStageDef, CampaignSaveV2, UnitLoadout } from '../shared/types';
import { getActiveArmy, getUsedArmyPoints } from '../simulation/economy/SquadGridPlacer';
import { buildStageEnemyDeployPlan } from '../simulation/squads/ArmyDeployer';
import { computeUnitStats } from '../simulation/units/EquipmentStats';
import { createFlagBadge } from './FlagRenderer';
import { createMedievalButton, drawParchmentPanel } from './MedievalUi';
import { UI_FONT } from './SwfAssetCatalog';
import { computePhysicalViewport } from './ViewportManager';

interface ForceSummary {
  name: string;
  pts: number;
  units: number;
  squads: number;
  totalDef: number;
  totalAtk: number;
  rosterLines: string[];
}

function summarizeLoadouts(name: string, pts: number, squads: number, items: Array<{ label: string; loadout: UnitLoadout }>): ForceSummary {
  let totalDef = 0;
  let totalAtk = 0;
  const counts = new Map<string, number>();
  for (const item of items) {
    const st = computeUnitStats(item.loadout);
    totalDef += st.maxDef;
    totalAtk += Object.values(st.attacks).reduce((a, b) => a + b, 0);
    counts.set(item.label, (counts.get(item.label) ?? 0) + 1);
  }
  const rosterLines = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([k, v]) => `• ${k} ×${v}`);
  return { name, pts, units: items.length, squads, totalDef, totalAtk, rosterLines };
}

function buildPlayerSummary(save: CampaignSaveV2): ForceSummary {
  const preset = getActiveArmy(save);
  const items: Array<{ label: string; loadout: UnitLoadout }> = [];
  let squads = 0;
  for (const sq of preset.squads) {
    if (sq.length > 0) squads += 1;
    for (const p of sq) {
      const u = save.units.find((x) => x.id === p.unitId);
      if (u) items.push({ label: u.name, loadout: u.loadout });
    }
  }
  return summarizeLoadouts(preset.name, getUsedArmyPoints(save, preset), squads, items);
}

function buildCampaignEnemySummary(stage: ActStageDef): ForceSummary {
  const stName = getStageText(stage).name;
  const plan = buildStageEnemyDeployPlan(stage);
  const items: Array<{ label: string; loadout: UnitLoadout }> = [];
  const squadSet = new Set<number>();
  let pts = 0;
  for (const e of plan.entries) {
    squadSet.add(e.squadIndex);
    const st = computeUnitStats(e.loadout);
    pts += st.pointValue;
    const eq = getEquipment(e.loadout.creatureId);
    const crt = eq ? getItemName(eq) : e.loadout.creatureId.replace(/^crt_/, '');
    items.push({ label: crt, loadout: e.loadout });
  }
  return summarizeLoadouts(stName, pts, squadSet.size, items);
}

function drawForceCard(
  scene: Phaser.Scene,
  overlay: Phaser.GameObjects.Container,
  cx: number,
  header: string,
  accentColor: string,
  borderColor: number,
  summary: ForceSummary,
  showPlayerFlag: CampaignSaveV2['flag'],
): void {
  overlay.add(drawParchmentPanel(scene, cx, 302, 276, 266, 0x17110d, borderColor, 0.94));
  overlay.add(scene.add.text(cx, 184, header, { fontFamily: UI_FONT, fontSize: '11px', fontStyle: 'bold', color: accentColor }).setOrigin(0.5));
  if (showPlayerFlag) overlay.add(createFlagBadge(scene, cx - 96, 218, 36, showPlayerFlag));
  overlay.add(
    scene.add
      .text(showPlayerFlag ? cx + 18 : cx, 218, summary.name, {
        fontFamily: UI_FONT,
        fontSize: '12.5px',
        fontStyle: 'bold',
        color: '#ffe8b0',
        align: 'center',
        wordWrap: { width: showPlayerFlag ? 196 : 246 },
      })
      .setOrigin(0.5),
  );
  overlay.add(
    scene.add
      .text(cx, 252, t('prebattle.summary', { pts: summary.pts, units: summary.units, squads: summary.squads }), {
        fontFamily: UI_FONT,
        fontSize: '10px',
        color: '#dfd2bc',
      })
      .setOrigin(0.5),
  );
  overlay.add(
    scene.add
      .text(cx, 272, t('prebattle.power', { def: summary.totalDef, atk: summary.totalAtk }), {
        fontFamily: UI_FONT,
        fontSize: '10.5px',
        fontStyle: 'bold',
        color: accentColor,
      })
      .setOrigin(0.5),
  );
  const roster = summary.rosterLines.length > 0 ? summary.rosterLines.join('\n') : t('prebattle.empty');
  overlay.add(
    scene.add
      .text(cx - 120, 294, roster, {
        fontFamily: UI_FONT,
        fontSize: '10px',
        color: '#d4c6af',
        lineSpacing: 5,
        wordWrap: { width: 244 },
      })
      .setOrigin(0, 0),
  );
}

export function openPreBattleInfoModal(
  scene: Phaser.Scene,
  params: {
    save: CampaignSaveV2;
    title: string;
    stage?: ActStageDef;
    enemySummaryOverride?: ForceSummary;
    onFight: () => void;
  },
): void {
  const { save, title, stage, enemySummaryOverride, onFight } = params;
  const vp = computePhysicalViewport();
  const overlay = scene.add.container(0, 0).setDepth(820);
  const dim = scene.add
    .rectangle(400, 300, Math.max(800, vp.worldW + 24), Math.max(600, vp.worldH + 24), 0x080605, 0.78)
    .setInteractive();
  const box = drawParchmentPanel(scene, 400, 300, 696, 424, 0x1c1411, 0xb0884a, 0.97);
  overlay.add([dim, box]);

  overlay.add(
    scene.add
      .text(400, 118, `${t('prebattle.title')}  •  ${title}`, {
        fontFamily: UI_FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffe07d',
      })
      .setOrigin(0.5),
  );

  const playerSummary = buildPlayerSummary(save);
  const enemySummary =
    enemySummaryOverride ??
    (stage
      ? buildCampaignEnemySummary(stage)
      : { name: title, pts: 0, units: 0, squads: 0, totalDef: 0, totalAtk: 0, rosterLines: [] });

  drawForceCard(scene, overlay, 234, t('prebattle.yourArmy'), '#9cf0a8', 0x4f7c54, playerSummary, save.flag);
  drawForceCard(scene, overlay, 566, t('prebattle.enemyArmy'), '#ff9c8a', 0x8a3b34, enemySummary, undefined);

  overlay.add(
    scene.add
      .text(400, 300, 'VS', {
        fontFamily: UI_FONT,
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#f2bf57',
      })
      .setOrigin(0.5),
  );

  const backBtn = createMedievalButton(
    scene,
    302,
    468,
    150,
    36,
    t('prebattle.back'),
    () => overlay.destroy(true),
    { bg: 0x4a3425, hover: 0x664834, fontSize: '12px' },
  );
  const fightBtn = createMedievalButton(
    scene,
    498,
    468,
    180,
    38,
    t('prebattle.fight'),
    () => {
      overlay.destroy(true);
      onFight();
    },
    { bg: 0x2e6b34, hover: 0x3f8f47, fontSize: '13px', disabled: playerSummary.units === 0 },
  );
  overlay.add([backBtn.container, fightBtn.container]);
}
