import type { EquipSlot, EquipmentDef, ItemRarity, ItemSetType } from '../../shared/types';

export type RarityFilter = 'all' | Extract<ItemRarity, 'common' | 'uncommon' | 'rare' | 'legendary'>;

export const RARITY_FILTER_OPTIONS: readonly RarityFilter[] = [
  'all',
  'common',
  'uncommon',
  'rare',
  'legendary',
];

export interface EquipmentFilterCriteria {
  slot?: 'all' | EquipSlot;
  setType?: 'all' | ItemSetType;
  rarity?: RarityFilter;
  searchQuery?: string;
  getLocalizedName?: (item: EquipmentDef) => string;
}

export function filterEquipment(
  items: readonly EquipmentDef[],
  criteria: EquipmentFilterCriteria,
): EquipmentDef[] {
  const q = (criteria.searchQuery ?? '').trim().toLowerCase();
  return items.filter((it) => {
    if (criteria.slot && criteria.slot !== 'all' && it.slot !== criteria.slot) return false;
    if (criteria.setType && criteria.setType !== 'all' && it.setType !== criteria.setType) return false;
    if (criteria.rarity && criteria.rarity !== 'all' && it.rarity !== criteria.rarity) return false;
    if (q.length > 0) {
      const enMatch = it.name.toLowerCase().includes(q);
      const locName = criteria.getLocalizedName ? criteria.getLocalizedName(it).toLowerCase() : '';
      if (!enMatch && !locName.includes(q)) return false;
    }
    return true;
  });
}
