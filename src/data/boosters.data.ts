import type { ItemSetType, StageRewardItem } from '../shared/types';

export type BoosterTier = 'stone' | 'iron' | 'steel' | 'gold' | 'daily';
export type BoosterFormat = 'booster' | 'starter' | 'special';

export interface BoosterSetMeta {
  id: ItemSetType;
  title: string;
  subtitle: string;
  artKey: string;
  accent: number;
}

export interface BoosterPackDef {
  id: string;
  swfId: number;
  visualFrame: number;
  setType: ItemSetType;
  tier: BoosterTier;
  format: BoosterFormat;
  name: string;
  cost: number;
  nbCommon: number;
  nbUncommon: number;
  nbRare: number;
  nbLegendary: number;
  fixedItems?: StageRewardItem[];
}

export const BOOSTER_SETS: readonly BoosterSetMeta[] = [
  {
    id: 'prime',
    title: '- HEROES -',
    subtitle: 'Bộ Prime (195 vật phẩm)',
    artKey: 'ui_booster_hero',
    accent: 0xd9a84e,
  },
  {
    id: 'expansion1',
    title: '- ASHES OF BERHYTE -',
    subtitle: 'Bản Mở Rộng (75 vật phẩm)',
    artKey: 'ui_booster_duel',
    accent: 0xd96b43,
  },
  {
    id: 'mythic',
    title: '- AGE OF MYTHS -',
    subtitle: 'Bộ Huyền Thoại (74 vật phẩm)',
    artKey: 'ui_booster_royal',
    accent: 0x9f7aea,
  },
];

interface PackTierTemplate {
  key: string;
  tier: BoosterTier;
  format: BoosterFormat;
  name: string;
  cost: number;
  nbCommon: number;
  nbUncommon: number;
  nbRare: number;
  nbLegendary: number;
}

const SET_PACK_TEMPLATES: readonly PackTierTemplate[] = [
  { key: 'stone_booster', tier: 'stone', format: 'booster', name: 'Stone Booster', cost: 380, nbCommon: 14, nbUncommon: 1, nbRare: 0, nbLegendary: 0 },
  { key: 'stone_starter', tier: 'stone', format: 'starter', name: 'Stone Starter', cost: 1160, nbCommon: 48, nbUncommon: 2, nbRare: 0, nbLegendary: 0 },
  { key: 'iron_booster', tier: 'iron', format: 'booster', name: 'Iron Booster', cost: 700, nbCommon: 10, nbUncommon: 5, nbRare: 0, nbLegendary: 0 },
  { key: 'iron_starter', tier: 'iron', format: 'starter', name: 'Iron Starter', cost: 2600, nbCommon: 30, nbUncommon: 20, nbRare: 0, nbLegendary: 0 },
  { key: 'steel_booster', tier: 'steel', format: 'booster', name: 'Steel Booster', cost: 2660, nbCommon: 8, nbUncommon: 5, nbRare: 2, nbLegendary: 0 },
  { key: 'steel_starter', tier: 'steel', format: 'starter', name: 'Steel Starter', cost: 7900, nbCommon: 20, nbUncommon: 25, nbRare: 5, nbLegendary: 0 },
  { key: 'gold_booster', tier: 'gold', format: 'booster', name: 'Gold Booster', cost: 10000, nbCommon: 0, nbUncommon: 10, nbRare: 4, nbLegendary: 1 },
];

function buildSetBoosterPacks(): BoosterPackDef[] {
  const sets: ItemSetType[] = ['prime', 'expansion1', 'mythic'];
  const packs: BoosterPackDef[] = [];
  let swfId = 0;
  for (const setType of sets) {
    for (const tpl of SET_PACK_TEMPLATES) {
      packs.push({
        id: `${setType}_${tpl.key}`,
        swfId,
        visualFrame: swfId + 1,
        setType,
        tier: tpl.tier,
        format: tpl.format,
        name: tpl.name,
        cost: tpl.cost,
        nbCommon: tpl.nbCommon,
        nbUncommon: tpl.nbUncommon,
        nbRare: tpl.nbRare,
        nbLegendary: tpl.nbLegendary,
      });
      swfId += 1;
    }
  }
  return packs;
}

export const BOOSTER_PACKS: readonly BoosterPackDef[] = buildSetBoosterPacks();

function mkDailyPack(
  id: string,
  swfId: number,
  visualFrame: number,
  name: string,
  cost: number,
  itemId: string,
  qty: number,
  rarity: 'common' | 'uncommon' | 'rare',
): BoosterPackDef {
  return {
    id,
    swfId,
    visualFrame,
    setType: 'prime',
    tier: 'daily',
    format: 'special',
    name,
    cost,
    nbCommon: rarity === 'common' ? qty : 0,
    nbUncommon: rarity === 'uncommon' ? qty : 0,
    nbRare: rarity === 'rare' ? qty : 0,
    nbLegendary: 0,
    fixedItems: [{ itemId, qty }],
  };
}

export const DAILY_SPECIAL_PACKS: readonly BoosterPackDef[] = [
  mkDailyPack('daily_undead', 22, 1, 'Gói Undead', 2000, 'crt_undead', 12, 'common'),
  mkDailyPack('daily_human', 23, 2, 'Gói Human', 2000, 'crt_human', 12, 'common'),
  mkDailyPack('daily_orc', 24, 3, 'Gói Orc', 2000, 'crt_orc', 12, 'common'),
  mkDailyPack('daily_vermin', 25, 4, 'Gói Vermin', 5000, 'crt_vermin', 12, 'uncommon'),
  mkDailyPack('daily_behemoth', 26, 5, 'Gói Steam Behemoth', 6000, 'crt_steam_behemot', 1, 'rare'),
  mkDailyPack('daily_reptilian', 27, 6, 'Gói Reptilian', 5000, 'crt_reptilian', 12, 'uncommon'),
  mkDailyPack('daily_octopod', 28, 7, 'Gói Octopod', 6000, 'crt_human_wizard', 1, 'rare'),
  mkDailyPack('daily_fire', 29, 8, 'Gói Fire Elemental', 6000, 'crt_fire_elem', 6, 'rare'),
  mkDailyPack('daily_water', 30, 9, 'Gói Water Elemental', 6000, 'crt_waterelemental', 6, 'rare'),
  mkDailyPack('daily_poison', 31, 10, 'Gói Poison Elemental', 6000, 'crt_poisonelemental', 6, 'rare'),
  mkDailyPack('daily_thunder', 32, 11, 'Gói Thunder Elemental', 6000, 'crt_thunderelemental', 6, 'rare'),
  mkDailyPack('daily_imp', 33, 12, 'Gói Imp', 5000, 'crt_imp', 12, 'uncommon'),
  mkDailyPack('daily_golem', 34, 13, 'Gói Golem', 5000, 'crt_construct', 12, 'uncommon'),
];

export const PRIME_DAILY_REWARD_PACK: BoosterPackDef = {
  id: 'prime_daily_reward',
  swfId: 21,
  visualFrame: 4,
  setType: 'prime',
  tier: 'daily',
  format: 'special',
  name: 'Gói Quà Điểm Danh (Hiếm)',
  cost: 0,
  nbCommon: 0,
  nbUncommon: 0,
  nbRare: 1,
  nbLegendary: 0,
};

export function getBoosterPackById(packId: string): BoosterPackDef | undefined {
  if (packId === PRIME_DAILY_REWARD_PACK.id) return PRIME_DAILY_REWARD_PACK;
  return (
    BOOSTER_PACKS.find((p) => p.id === packId) ??
    DAILY_SPECIAL_PACKS.find((p) => p.id === packId)
  );
}

export function getPacksBySet(setType: ItemSetType): BoosterPackDef[] {
  return BOOSTER_PACKS.filter((p) => p.setType === setType);
}
