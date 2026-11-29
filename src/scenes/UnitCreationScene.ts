import Phaser from 'phaser';
import { t } from '../i18n';
import { gameAudio } from '../rendering/AudioManager';
import { drawParchmentPanel } from '../rendering/MedievalUi';
import { ensurePaperDollTexture } from '../rendering/PaperDollRenderer';
import { UI_FONT } from '../rendering/SwfAssetCatalog';
import { resumeGuidedTutorialInScene } from '../rendering/TutorialOverlay';
import { UnitCreatorPicker, type ItemFilterTab } from '../rendering/UnitCreatorPicker';
import { renderUnitCreatorPreview } from '../rendering/UnitCreatorPreview';
import { computePhysicalViewport, drawFullBleedBackground } from '../rendering/ViewportManager';
import type { EquipSlot, UnitLoadout } from '../shared/types';
import { getMaxAllowedQuantity } from '../simulation/economy/ArmyBuilder';
import type { CampaignManager } from '../simulation/economy/CampaignManager';
import { SaveManager } from '../simulation/economy/SaveManager';
import { sanitizeLoadout } from '../simulation/units/EquipmentStats';

export class UnitCreationScene extends Phaser.Scene {
  private campaign!: CampaignManager;
  private squadIndex: number | null = 0;
  private editUnitId?: string;
  private editingOldLoadout?: UnitLoadout;
  private editingOldQty = 0;

  private loadout!: UnitLoadout;
  private quantity = 1;
  private activeFilter: ItemFilterTab = 'all';
  private leftContainer!: Phaser.GameObjects.Container;
  private picker!: UnitCreatorPicker;
  private previewSprite: Phaser.GameObjects.Image | null = null;
  private animTimer = 0;
  private errorTxt!: Phaser.GameObjects.Text;

  constructor() {
    super({ key: 'UnitCreationScene' });
  }

  public init(data: { squadIndex?: number | null; editUnitId?: string }): void {
    this.squadIndex = data.squadIndex !== undefined ? data.squadIndex : null;
    this.editUnitId = data.editUnitId;
    this.activeFilter = 'all';
  }

  public create(): void {
    this.campaign = this.registry.get('campaign') as CampaignManager;
    const save = this.campaign.getSave();

    const existing = this.editUnitId ? save.units.find((u) => u.id === this.editUnitId) : undefined;
    if (existing) {
      this.loadout = { ...existing.loadout };
      this.editingOldLoadout = { ...existing.loadout };
      this.editingOldQty = existing.quantity;
      this.quantity = existing.quantity;
      this.squadIndex = null;
    } else {
      const defaultCreature = (save.inventory.crt_human ?? 0) > 0 ? 'crt_human' : 'crt_human_wizard';
      this.loadout = {
        creatureId: defaultCreature,
        weaponId: null,
        shieldId: null,
        armorId: null,
        specialId: null,
      };
      this.editingOldLoadout = undefined;
      this.editingOldQty = 0;
      const maxQ = getMaxAllowedQuantity(save, this.loadout, this.squadIndex);
      this.quantity = Math.min(6, Math.max(1, maxQ));
    }

    drawFullBleedBackground(this, 'bg_stone_ui', 0x18120f, 0.08);
    const barW = Math.max(800, Math.ceil(computePhysicalViewport().worldW + 12));
    drawParchmentPanel(this, 400, 24, barW, 48, 0x1c1511, 0xc9a155, 0.97);
    const destText = this.squadIndex !== null ? t('creator.destSquad', { sq: this.squadIndex + 1 }) : t('creator.destPool');
    this.add.text(16, 13, t('creator.title', { dest: destText }), {
      fontFamily: UI_FONT,
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#f5d27a',
    });

    this.leftContainer = this.add.container(0, 0);
    this.picker = new UnitCreatorPicker(this);
    this.errorTxt = this.add
      .text(196, 576, '', { fontFamily: UI_FONT, fontSize: '11px', color: '#ff948a' })
      .setOrigin(0.5);

    this.refresh();
    resumeGuidedTutorialInScene(this, this.campaign);
  }

  public update(_t: number, dtMs: number): void {
    this.animTimer += dtMs / 1000;
    if (this.previewSprite && this.previewSprite.active) {
      const f = Math.floor(this.animTimer * 5) % 6;
      const key = ensurePaperDollTexture(this, this.loadout, 'idle', f);
      if (this.previewSprite.texture.key !== key) {
        this.previewSprite.setTexture(key);
      }
    }
  }

  private refresh(): void {
    const save = this.campaign.getSave();
    this.loadout = sanitizeLoadout(this.loadout);

    const maxQty = getMaxAllowedQuantity(save, this.loadout, this.squadIndex, this.editUnitId);
    this.quantity = maxQty > 0 ? Math.max(1, Math.min(this.quantity, maxQty)) : 0;

    this.leftContainer.destroy(true);
    this.leftContainer = this.add.container(0, 0);
    this.previewSprite = renderUnitCreatorPreview(this, this.leftContainer, {
      loadout: this.loadout,
      quantity: this.quantity,
      maxQty,
      squadIndex: this.squadIndex,
      isEditing: Boolean(this.editUnitId),
      animFrame: Math.floor(this.animTimer * 5) % 6,
      callbacks: {
        onUnequipSlot: (slot) => this.applySlot(slot, null),
        onUnequipAll: () => {
          this.loadout = {
            creatureId: this.loadout.creatureId,
            weaponId: null,
            shieldId: null,
            armorId: null,
            specialId: null,
          };
          gameAudio.playSfx(this, 'SFX_EQUIPITEM', 0.45);
          this.refresh();
        },
        onChangeQuantity: (nextQty) => {
          this.quantity = nextQty;
          this.refresh();
        },
        onCancel: () => this.scene.start('ArmyFormationScene'),
        onSave: (unitName) => {
          const res = this.campaign.saveUnit({
            id: this.editUnitId,
            name: unitName,
            loadout: this.loadout,
            quantity: this.quantity,
            squadIndex: this.squadIndex,
          });
          if (!res.ok) {
            this.errorTxt.setText(res.reason ?? t('creator.errSave'));
            return;
          }
          SaveManager.save(this.campaign);
          this.scene.start('ArmyFormationScene');
        },
      },
    });

    this.picker.render({
      save,
      loadout: this.loadout,
      activeFilter: this.activeFilter,
      editingOldLoadout: this.editingOldLoadout,
      editingOldQty: this.editingOldQty,
      callbacks: {
        onSelectFilter: (f) => {
          this.activeFilter = f;
          this.refresh();
        },
        onEquipItem: (slot, itemId) => this.applySlot(slot, itemId),
      },
    });
  }

  private applySlot(slot: EquipSlot, itemId: string | null): void {
    if (slot === 'creature' && itemId) this.loadout.creatureId = itemId;
    else if (slot === 'weapon') this.loadout.weaponId = itemId;
    else if (slot === 'shield') this.loadout.shieldId = itemId;
    else if (slot === 'armor') this.loadout.armorId = itemId;
    else if (slot === 'special') this.loadout.specialId = itemId;
    gameAudio.playSfx(this, 'SFX_EQUIPITEM', 0.45);
    this.errorTxt.setText('');
    this.refresh();
  }
}
