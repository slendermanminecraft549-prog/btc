import Phaser from 'phaser';
import { t } from '../i18n';
import { getItemDescription, getItemName } from '../i18n/itemFormatter';
import type { EquipSlot, EquipmentDef, ItemSetType } from '../shared/types';
import type { RarityFilter } from '../simulation/economy/ItemFilterHelper';
import { createMedievalButton, drawPanel } from './MedievalUi';
import { UI_FONT } from './SwfAssetCatalog';
import { fitTextToWidth, UI_THEME } from './UiTheme';

export type CollectionFilter = 'all' | EquipSlot;
export type SetFilter = 'all' | ItemSetType;

export const COLL_TABS: ReadonlyArray<{ id: CollectionFilter; key: string }> = [
  { id: 'all', key: 'coll.tabAll' },
  { id: 'creature', key: 'coll.tabCreature' },
  { id: 'weapon', key: 'coll.tabWeapon' },
  { id: 'shield', key: 'coll.tabShield' },
  { id: 'armor', key: 'coll.tabArmor' },
  { id: 'special', key: 'coll.tabSpecial' },
];

export const COLL_SET_TABS: ReadonlyArray<{ id: SetFilter; key: string }> = [
  { id: 'all', key: 'coll.setAll' },
  { id: 'prime', key: 'coll.setPrime' },
  { id: 'expansion1', key: 'coll.setExp' },
  { id: 'mythic', key: 'coll.setMythic' },
];

export const COLL_RARITIES: RarityFilter[] = ['all', 'common', 'uncommon', 'rare', 'legendary'];

export function renderCollectionBottomBar(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  params: {
    selectedItem: EquipmentDef;
    ownedQty: number;
    statusMsg: string;
    onSell: () => void;
  },
): void {
  const { selectedItem: sel, ownedQty, statusMsg, onSell } = params;
  const selName = getItemName(sel);
  const infoBar = drawPanel(scene, 400, 577, 776, 36, {
    fill: UI_THEME.bgPanel,
    border: UI_THEME.borderGold,
    radius: 7,
  });
  const rarLabel = t(`rarity.${sel.rarity}`).toUpperCase();
  const defStr = `${sel.defBonus >= 0 ? '+' : ''}${sel.defBonus}`;
  const infoTxt = scene.add.text(
    24,
    567,
    `#${(sel.swfId ?? 0) + 1} ${selName} [${rarLabel}] ×${ownedQty} • ${t('coll.statsLine', {
      pts: sel.pointValue,
      def: defStr,
      slot: t(`slot.${sel.slot}`).toUpperCase(),
    })}` + (statusMsg ? `  —  ${statusMsg}` : ''),
    { fontFamily: UI_FONT, fontSize: '10px', fontStyle: 'bold', color: statusMsg ? '#9cf0a8' : UI_THEME.goldText },
  );
  fitTextToWidth(infoTxt, 620);

  const descTxt = scene.add.text(24, 581, getItemDescription(sel), {
    fontFamily: UI_FONT,
    fontSize: '8.5px',
    color: UI_THEME.textMuted,
    wordWrap: { width: 620 },
    maxLines: 1,
  });
  const sellBtn = createMedievalButton(scene, 718, 577, 118, 26, t('coll.sellBtn'), onSell, {
    variant: 'primary',
    fontSize: '10.5px',
    disabled: ownedQty <= 0,
  });
  container.add([infoBar, infoTxt, descTxt, sellBtn.container]);
}
