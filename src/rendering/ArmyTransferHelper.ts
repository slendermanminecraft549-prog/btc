import type Phaser from 'phaser';
import { t } from '../i18n';
import type { CampaignManager } from '../simulation/economy/CampaignManager';
import { SaveManager } from '../simulation/economy/SaveManager';
import { getAvailableUnitCount } from '../simulation/economy/SquadGridPlacer';
import { computeUnitStats } from '../simulation/units/EquipmentStats';
import { gameAudio } from './AudioManager';

export interface TransferStepResult {
  nextSelectedUnitId?: string | null;
  nextHeldUnitId?: string | null;
  nextDragStartTime?: number;
  unsavedChanged?: boolean;
  flashTarget?: { scope: 'squad' | 'army'; squadIndex: number; color: number } | null;
  message?: string;
}

export function executeSquadCellDown(params: {
  scene: Phaser.Scene;
  campaign: CampaignManager;
  sqIdx: number;
  col: 0 | 1 | 2;
  row: number;
  ptr: Phaser.Input.Pointer;
  heldUnitId: string | null;
  rapidActive: boolean;
}): TransferStepResult | null {
  const { scene, campaign, sqIdx, col, row, ptr, heldUnitId, rapidActive } = params;

  if (ptr.rightButtonDown()) {
    const removed = campaign.removeUnitCell(sqIdx, col, row);
    if (!removed) return null;
    SaveManager.save(campaign);
    return {
      unsavedChanged: true,
      message: t('army.removedCell', { sq: sqIdx + 1, col: col + 1, row: row + 1 }),
    };
  }

  if (heldUnitId) {
    return executePlaceUnitAtCell({ scene, campaign, sqIdx, col, row, unitId: heldUnitId, rapidActive });
  }

  const removed = campaign.removeUnitCell(sqIdx, col, row);
  if (!removed) return null;
  SaveManager.save(campaign);
  return {
    nextSelectedUnitId: removed.unitId,
    nextHeldUnitId: removed.unitId,
    nextDragStartTime: ptr.downTime,
    unsavedChanged: true,
    message: t('army.liftedCell'),
  };
}

export function executePlaceUnitAtCell(params: {
  scene: Phaser.Scene;
  campaign: CampaignManager;
  sqIdx: number;
  col: 0 | 1 | 2;
  row: number;
  unitId: string;
  rapidActive: boolean;
}): TransferStepResult {
  const { scene, campaign, sqIdx, col, row, unitId, rapidActive } = params;
  const res = campaign.placeUnitCell(sqIdx, unitId, col, row);
  if (!res.ok) {
    return { message: res.reason };
  }

  gameAudio.playSfx(scene, 'SFX_EQUIPITEM', 0.4);
  SaveManager.save(campaign);
  const updated = campaign.getSave();
  const placedUnit = updated.units.find((u) => u.id === unitId);
  let flashTarget: TransferStepResult['flashTarget'] = null;
  if (placedUnit) {
    const auras = computeUnitStats(placedUnit.loadout).auras;
    if (auras.length > 0) {
      flashTarget = { scope: auras[0].target === 'squad' ? 'squad' : 'army', squadIndex: sqIdx, color: 0xffe680 };
    }
  }
  const keepHolding = rapidActive && getAvailableUnitCount(updated, unitId) > 0;
  return {
    nextHeldUnitId: keepHolding ? unitId : null,
    unsavedChanged: true,
    flashTarget,
    message: t('army.placedCell', { name: placedUnit?.name ?? '', sq: sqIdx + 1, col: col + 1, row: row + 1 }),
  };
}

export function executeFillSelectedIntoSquad(
  scene: Phaser.Scene,
  campaign: CampaignManager,
  selectedUnitId: string | null,
  squadIndex: number,
): TransferStepResult {
  const unit = campaign.getSave().units.find((u) => u.id === selectedUnitId);
  if (!unit) return { message: t('army.selectFirst') };
  let placed = 0;
  for (const col of [2, 1, 0] as Array<0 | 1 | 2>) {
    for (let row = 0; row < 6; row += 1) {
      if (placed >= 6 || getAvailableUnitCount(campaign.getSave(), unit.id) <= 0) break;
      if (campaign.placeUnitCell(squadIndex, unit.id, col, row).ok) placed += 1;
    }
    if (placed > 0) break;
  }
  if (placed === 0) {
    return { message: t('army.noEmptyCell') };
  }
  SaveManager.save(campaign);
  gameAudio.playSfx(scene, 'SFX_EQUIPITEM', 0.45);
  return {
    unsavedChanged: true,
    message: t('army.filledSquad', { count: placed, name: unit.name, sq: squadIndex + 1 }),
  };
}
