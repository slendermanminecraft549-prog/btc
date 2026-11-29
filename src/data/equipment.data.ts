import type { EquipmentDef } from '../shared/types';
import { CREATURES_CATALOG } from './catalog/creatures.catalog';
import { WEAPONS_PART1_CATALOG } from './catalog/weapons1.catalog';

// Core Prime Creatures & Weapons (re-exported from complete 344-item SWF catalog)
export const CORE_EQUIPMENT: EquipmentDef[] = [
  ...CREATURES_CATALOG.filter((it) => it.setType === 'prime'),
  ...WEAPONS_PART1_CATALOG,
];
