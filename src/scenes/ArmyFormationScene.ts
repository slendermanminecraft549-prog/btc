import Phaser from 'phaser';
import { t } from '../i18n';
import { openRenameArmyModal, renderArmySidebars } from '../rendering/ArmySidebarsView';
import { executeFillSelectedIntoSquad, executePlaceUnitAtCell, executeSquadCellDown, type TransferStepResult } from '../rendering/ArmyTransferHelper';
import { openConfirmDeleteAllUnitsModal, renderArmyUnitStrip, VISIBLE_POOL_SLOTS } from '../rendering/ArmyUnitStripView';
import { gameAudio } from '../rendering/AudioManager';
import { ensurePaperDollTexture, paperDollScale } from '../rendering/PaperDollRenderer';
import { drawSquadFootprintHighlight, renderSquadGridsCenter } from '../rendering/SquadGridView';
import { UI_FONT } from '../rendering/SwfAssetCatalog';
import { renderTopMenuBar } from '../rendering/TopMenuBar';
import { resumeGuidedTutorialInScene } from '../rendering/TutorialOverlay';
import { drawFullBleedBackground } from '../rendering/ViewportManager';
import type { CampaignManager } from '../simulation/economy/CampaignManager';
import { SaveManager } from '../simulation/economy/SaveManager';
import { getActiveArmy, getAvailableUnitCount, isArmySlotUnlocked, isSquadActiveInArmy } from '../simulation/economy/SquadGridPlacer';
import { computeUnitStats } from '../simulation/units/EquipmentStats';

export class ArmyFormationScene extends Phaser.Scene {
  private campaign!: CampaignManager;
  private selectedSquadIndex = 0;
  private selectedUnitId: string | null = null;
  private hoveredUnitId: string | null = null;
  private heldUnitId: string | null = null;
  private dragStartTime = 0;
  private scrollOffset = 0;
  private rapidPaintToggle = false;
  private unsavedChanges = false;
  private hoverCell: { sqIdx: number; col: 0 | 1 | 2; row: number } | null = null;
  private flashTarget: { scope: 'squad' | 'army'; squadIndex: number; color: number } | null = null;
  private contentContainer!: Phaser.GameObjects.Container;
  private hoverOverlay: Phaser.GameObjects.Graphics | null = null;
  private ghostSprite!: Phaser.GameObjects.Image;
  private statusText!: Phaser.GameObjects.Text;
  private ctrlKey: Phaser.Input.Keyboard.Key | null = null;

  constructor() {
    super({ key: 'ArmyFormationScene' });
  }

  public create(): void {
    gameAudio.playMusic(this, 'MUSIC_UI_ARMY', 0.32);
    this.campaign = this.registry.get('campaign') as CampaignManager;
    this.selectedUnitId = this.campaign.getSave().units[0]?.id ?? null;
    this.heldUnitId = null; this.hoveredUnitId = null; this.hoverCell = null;
    this.flashTarget = null; this.hoverOverlay = null; this.rapidPaintToggle = false; this.unsavedChanges = false;

    drawFullBleedBackground(this, 'bg_stone_ui', 0x1a1411, 0.08);

    this.contentContainer = this.add.container(0, 0);
    this.ghostSprite = this.add.image(-200, -200, '__DEFAULT').setDepth(750).setVisible(false).setAlpha(0.86);
    this.statusText = this.add.text(400, 585, '', { fontFamily: UI_FONT, fontSize: '11px', color: '#ffe082' }).setOrigin(0.5).setDepth(710);

    this.input.mouse?.disableContextMenu();
    if (this.input.keyboard) {
      this.ctrlKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.CTRL);
      this.input.keyboard.on('keydown-ESC', () => this.cancelHeldUnit());
    }
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.ghostSprite.visible) this.ghostSprite.setPosition(p.worldX, p.worldY - 8);
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (this.heldUnitId && !this.hoverCell && p.downTime === this.dragStartTime && p.getDuration() > 140) {
        this.cancelHeldUnit(t('army.returnedToStrip'));
      }
    });
    this.refresh();
    resumeGuidedTutorialInScene(this, this.campaign);
  }

  public update(): void {
    if (this.ctrlKey && Phaser.Input.Keyboard.JustDown(this.ctrlKey) && this.selectedUnitId && !this.heldUnitId) {
      if (getAvailableUnitCount(this.campaign.getSave(), this.selectedUnitId) > 0) this.setHeldUnit(this.selectedUnitId);
    } else if (this.ctrlKey && Phaser.Input.Keyboard.JustUp(this.ctrlKey) && !this.rapidPaintToggle && this.heldUnitId) {
      this.cancelHeldUnit();
    }
  }

  private isRapidActive(): boolean {
    return this.rapidPaintToggle || Boolean(this.ctrlKey?.isDown);
  }

  private setHeldUnit(unitId: string | null): void {
    this.heldUnitId = unitId;
    const save = this.campaign.getSave();
    const unit = unitId ? save.units.find((u) => u.id === unitId) : undefined;
    if (!unit) {
      this.ghostSprite.setVisible(false);
      if (this.hoverOverlay) drawSquadFootprintHighlight(this.hoverOverlay, save, null, null);
      return;
    }
    const st = computeUnitStats(unit.loadout);
    const ptr = this.input.activePointer;
    this.ghostSprite
      .setTexture(ensurePaperDollTexture(this, unit.loadout, 'idle', 0))
      .setScale(paperDollScale(st.caseHeight >= 3 ? 0.76 : st.caseWidth > 1 ? 0.68 : 0.58))
      .setPosition(ptr.worldX, ptr.worldY - 8)
      .setVisible(true);
    if (this.hoverOverlay) drawSquadFootprintHighlight(this.hoverOverlay, save, this.hoverCell, this.heldUnitId);
  }

  private cancelHeldUnit(msg?: string): void {
    this.setHeldUnit(null);
    this.refresh(msg);
  }

  private applyTransferResult(res: TransferStepResult | null): void {
    if (!res) return;
    if (res.nextSelectedUnitId !== undefined) this.selectedUnitId = res.nextSelectedUnitId;
    if (res.nextDragStartTime !== undefined) this.dragStartTime = res.nextDragStartTime;
    if (res.unsavedChanged) this.unsavedChanges = true;
    if (res.flashTarget !== undefined) this.flashTarget = res.flashTarget;
    if (res.nextHeldUnitId !== undefined) this.setHeldUnit(res.nextHeldUnitId);
    this.refresh(res.message);
  }

  private refresh(msg?: string): void {
    this.contentContainer.destroy(true);
    this.contentContainer = this.add.container(0, 0);
    if (msg) this.statusText.setText(msg);

    const save = this.campaign.getSave();
    if (!isSquadActiveInArmy(save.activeArmyIndex ?? 0, this.selectedSquadIndex)) this.selectedSquadIndex = 2;
    if (this.selectedUnitId && !save.units.some((u) => u.id === this.selectedUnitId)) {
      this.selectedUnitId = save.units[0]?.id ?? null;
    }
    const maxOffset = Math.max(0, save.units.length - VISIBLE_POOL_SLOTS);
    this.scrollOffset = Math.min(this.scrollOffset, maxOffset);

    renderTopMenuBar(this, save, 'army', this.contentContainer);
    renderArmyUnitStrip(this, this.contentContainer, {
      save,
      selectedUnitId: this.selectedUnitId,
      heldUnitId: this.heldUnitId,
      scrollOffset: this.scrollOffset,
      rapidPaint: this.isRapidActive(),
      callbacks: {
        onPickUnitFromPool: (unitId, ptr) => {
          this.selectedUnitId = unitId;
          this.dragStartTime = ptr.downTime;
          const avail = getAvailableUnitCount(save, unitId);
          this.setHeldUnit(avail > 0 ? unitId : null);
          this.refresh(avail > 0 ? t('army.holdingUnit', { name: save.units.find((u) => u.id === unitId)?.name ?? '' }) : t('army.noAvailUnit'));
        },
        onHoverUnit: (unitId) => { this.hoveredUnitId = unitId; },
        onScroll: (d) => { this.scrollOffset = Math.max(0, Math.min(maxOffset, this.scrollOffset + d)); this.refresh(); },
        onToggleRapidPaint: () => {
          this.rapidPaintToggle = !this.rapidPaintToggle;
          const hold = this.rapidPaintToggle && this.selectedUnitId && getAvailableUnitCount(save, this.selectedUnitId) > 0;
          this.setHeldUnit(hold ? this.selectedUnitId : null);
          this.refresh(this.rapidPaintToggle ? t('army.rapidOn') : t('army.rapidOff'));
        },
        onNewUnit: () => this.scene.start('UnitCreationScene', { squadIndex: null }),
        onEditUnit: (u) => this.scene.start('UnitCreationScene', { squadIndex: null, editUnitId: u.id }),
        onDeleteUnit: (u) => {
          const finish = (txt: string) => {
            SaveManager.save(this.campaign);
            this.selectedUnitId = null;
            this.setHeldUnit(null);
            this.refresh(txt);
          };
          const isCtrl = Boolean(this.ctrlKey?.isDown || (window.event as MouseEvent | undefined)?.ctrlKey);
          if (isCtrl && save.units.length > 0) {
            this.setHeldUnit(null);
            openConfirmDeleteAllUnitsModal(this, save.units.length, () => finish(t('army.disbandedAll', { count: this.campaign.deleteAllUnits() })));
          } else if (u) {
            this.campaign.deleteUnit(u.id);
            finish(t('army.disbanded', { name: u.name }));
          }
        },
      },
    });

    this.hoverOverlay = renderSquadGridsCenter(this, this.contentContainer, {
      save,
      selectedSquadIndex: this.selectedSquadIndex,
      selectedUnitId: this.selectedUnitId,
      flashTarget: this.flashTarget,
      callbacks: {
        onSelectSquad: (sqIdx) => { this.selectedSquadIndex = sqIdx; this.refresh(); },
        onCellHover: (sqIdx, col, row) => {
          this.hoverCell = { sqIdx, col, row };
          if (this.hoverOverlay) drawSquadFootprintHighlight(this.hoverOverlay, this.campaign.getSave(), this.hoverCell, this.heldUnitId);
        },
        onCellOut: () => {
          this.hoverCell = null;
          if (this.hoverOverlay) drawSquadFootprintHighlight(this.hoverOverlay, save, null, null);
        },
        onCellPointerDown: (sqIdx, col, row, ptr) => {
          this.selectedSquadIndex = sqIdx;
          this.applyTransferResult(executeSquadCellDown({ scene: this, campaign: this.campaign, sqIdx, col, row, ptr, heldUnitId: this.heldUnitId, rapidActive: this.isRapidActive() }));
        },
        onCellPointerUp: (sqIdx, col, row, ptr) => {
          if (this.heldUnitId && !ptr.rightButtonDown() && ptr.downTime === this.dragStartTime && ptr.getDuration() > 140) {
            this.applyTransferResult(executePlaceUnitAtCell({ scene: this, campaign: this.campaign, sqIdx, col, row, unitId: this.heldUnitId, rapidActive: this.isRapidActive() }));
          }
        },
        onCycleSpeed: (sqIdx) => {
          const next = this.campaign.cycleSpeed(sqIdx);
          this.unsavedChanges = true;
          SaveManager.save(this.campaign);
          this.refresh(t('army.speedChanged', { sq: sqIdx + 1, speed: t(`speed.${next}`) }));
        },
        onOpenRename: () =>
          openRenameArmyModal(this, getActiveArmy(this.campaign.getSave()).name, (nextName) => {
            this.campaign.renameActiveArmy(nextName);
            SaveManager.save(this.campaign);
            this.refresh(t('army.renamed', { name: nextName }));
          }),
      },
    });
    this.flashTarget = null;
    if (this.heldUnitId) drawSquadFootprintHighlight(this.hoverOverlay, save, this.hoverCell, this.heldUnitId);

    renderArmySidebars(this, this.contentContainer, {
      save,
      inspectedUnit: save.units.find((u) => u.id === (this.hoveredUnitId ?? this.heldUnitId ?? this.selectedUnitId)),
      selectedSquadIndex: this.selectedSquadIndex,
      hasUnsavedChanges: this.unsavedChanges,
      callbacks: {
        onSelectArmyPreset: (idx) => {
          if (!isArmySlotUnlocked(this.campaign.getSave(), idx)) {
            this.statusText.setText(t('army.slotLockedMsg', { idx: idx + 1 }));
            return;
          }
          this.campaign.selectArmyPreset(idx);
          SaveManager.save(this.campaign);
          this.unsavedChanges = false;
          this.setHeldUnit(null);
          this.refresh(t('army.presetLoaded', { idx: idx + 1 }));
        },
        onFillSquadColumn: () => this.applyTransferResult(executeFillSelectedIntoSquad(this, this.campaign, this.selectedUnitId, this.selectedSquadIndex)),
        onSaveArmy: () => {
          SaveManager.save(this.campaign);
          this.unsavedChanges = false;
          gameAudio.playSfx(this, 'SFX_EQUIPITEM', 0.45);
          this.refresh(t('army.saved', { name: getActiveArmy(this.campaign.getSave()).name }));
        },
        onResetArmy: () => {
          this.campaign.resetActiveArmy();
          this.unsavedChanges = true;
          SaveManager.save(this.campaign);
          this.setHeldUnit(null);
          this.refresh(t('army.resetDone'));
        },
      },
    });
  }
}
