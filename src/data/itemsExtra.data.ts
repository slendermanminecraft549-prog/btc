import type { EquipmentDef } from '../shared/types';
import { ARMORS_CATALOG } from './catalog/armors.catalog';
import { CREATURES_CATALOG } from './catalog/creatures.catalog';
import { SHIELDS_CATALOG } from './catalog/shields.catalog';
import { SPECIALS_CATALOG } from './catalog/specials.catalog';
import { WEAPONS_PART1_CATALOG } from './catalog/weapons1.catalog';
import { WEAPONS_PART2_CATALOG } from './catalog/weapons2.catalog';
import { CORE_EQUIPMENT } from './equipment.data';
import { MYTHIC_EQUIPMENT } from './itemsMythic.data';

export const EXTRA_EQUIPMENT: EquipmentDef[] = [
  ...WEAPONS_PART2_CATALOG.filter((it) => it.setType === 'prime'),
  ...SHIELDS_CATALOG.filter((it) => it.setType === 'prime'),
  ...ARMORS_CATALOG.filter((it) => it.setType === 'prime'),
  ...SPECIALS_CATALOG.filter((it) => it.setType === 'prime'),
];

// Complete 344-item catalog ordered by slot (Creatures, Weapons, Shields, Armors, Specials)
export const ALL_EQUIPMENT: EquipmentDef[] = [
  ...CREATURES_CATALOG,
  ...WEAPONS_PART1_CATALOG,
  ...WEAPONS_PART2_CATALOG,
  ...SHIELDS_CATALOG,
  ...ARMORS_CATALOG,
  ...SPECIALS_CATALOG,
];

export const EQUIPMENT_BY_ID: Record<string, EquipmentDef> = Object.fromEntries(
  ALL_EQUIPMENT.map((item) => [item.id, item]),
);

export const EQUIPMENT_BY_SWF_ID: Map<number, EquipmentDef> = new Map(
  ALL_EQUIPMENT.filter((item) => typeof item.swfId === 'number').map((item) => [item.swfId!, item]),
);

export function getEquipment(id: string | null | undefined): EquipmentDef | undefined {
  if (!id) return undefined;
  return EQUIPMENT_BY_ID[id];
}

export function getEquipmentBySwfId(swfId: number | null | undefined): EquipmentDef | undefined {
  if (swfId === null || swfId === undefined || swfId < 0) return undefined;
  return EQUIPMENT_BY_SWF_ID.get(swfId);
}

export { CORE_EQUIPMENT, MYTHIC_EQUIPMENT };
