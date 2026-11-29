import type { EquipmentDef } from '../shared/types';
import { ARMORS_CATALOG } from './catalog/armors.catalog';
import { CREATURES_CATALOG } from './catalog/creatures.catalog';
import { SHIELDS_CATALOG } from './catalog/shields.catalog';
import { SPECIALS_CATALOG } from './catalog/specials.catalog';
import { WEAPONS_PART2_CATALOG } from './catalog/weapons2.catalog';

// Expansion 1 & Mythic Heroes / Relics from Battle Cry: Age of Myths SWF
export const MYTHIC_EQUIPMENT: EquipmentDef[] = [
  ...CREATURES_CATALOG.filter((it) => it.setType !== 'prime'),
  ...WEAPONS_PART2_CATALOG.filter((it) => it.setType !== 'prime'),
  ...SHIELDS_CATALOG.filter((it) => it.setType !== 'prime'),
  ...ARMORS_CATALOG.filter((it) => it.setType !== 'prime'),
  ...SPECIALS_CATALOG.filter((it) => it.setType !== 'prime'),
];
