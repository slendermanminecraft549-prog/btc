import { describe, expect, it } from 'vitest';
import {
  BOOSTER_PACKS,
  BOOSTER_SETS,
  DAILY_SPECIAL_PACKS,
  getBoosterPackById,
  getPacksBySet,
} from '../src/data/boosters.data';
import { ALL_EQUIPMENT, getEquipment } from '../src/data/itemsExtra.data';
import type { ItemRarity, ItemSetType } from '../src/shared/types';
import {
  getRarityPool,
  getTodaySpecialPacks,
  isArtilleryItem,
  MAX_ARTILLERY_PER_PACK,
  openBoosterPack,
} from '../src/simulation/economy/BoosterOpener';
import { CampaignManager } from '../src/simulation/economy/CampaignManager';

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('SWF 1:1 Gacha (Booster Packs, GiveRandom & Daily/Weekly Rotation)', () => {
  it('defines exact 21 set packs (7 per set) and 13 daily/weekly special creature packs', () => {
    expect(BOOSTER_SETS.length).toBe(3);
    expect(BOOSTER_PACKS.length).toBe(21);
    expect(DAILY_SPECIAL_PACKS.length).toBe(13);

    for (const setMeta of BOOSTER_SETS) {
      const packs = getPacksBySet(setMeta.id);
      expect(packs.length).toBe(7);
      expect(packs.map((p) => p.cost)).toEqual([380, 1160, 700, 2600, 2660, 7900, 10000]);
      expect(packs.map((p) => p.nbCommon + p.nbUncommon + p.nbRare + p.nbLegendary)).toEqual([
        15, 50, 15, 50, 15, 50, 15,
      ]);
    }

    for (const dp of DAILY_SPECIAL_PACKS) {
      expect(dp.fixedItems?.length).toBe(1);
      const reward = dp.fixedItems![0];
      const def = getEquipment(reward.itemId);
      expect(def).toBeDefined();
      expect(def!.slot).toBe('creature');
    }
  });

  it('has non-empty item pools for every (setType, rarity) covering all 344 items', () => {
    const sets: ItemSetType[] = ['prime', 'expansion1', 'mythic'];
    const rarities: ItemRarity[] = ['common', 'uncommon', 'rare', 'legendary'];
    let total = 0;
    for (const s of sets) {
      for (const r of rarities) {
        const pool = getRarityPool(s, r);
        expect(pool.length).toBeGreaterThan(0);
        total += pool.length;
      }
    }
    expect(total).toBe(ALL_EQUIPMENT.length);
  });

  it('enforces exact SWF rarity totals, set exclusivity, no duplicates, and <= 3 artillery across all 21 packs', () => {
    for (let seed = 1; seed <= 5; seed += 1) {
      const rng = createSeededRng(seed * 9973);
      for (const pack of BOOSTER_PACKS) {
        const rolled = openBoosterPack(pack, rng);
        const ids = rolled.map((r) => r.itemId);
        expect(new Set(ids).size).toBe(ids.length);

        const counts: Record<ItemRarity, number> = {
          common: 0,
          uncommon: 0,
          rare: 0,
          epic: 0,
          legendary: 0,
        };
        let artilleryQty = 0;

        for (const entry of rolled) {
          expect(entry.qty).toBeGreaterThan(0);
          const def = getEquipment(entry.itemId)!;
          expect(def).toBeDefined();
          expect(def.setType).toBe(pack.setType);
          counts[def.rarity] += entry.qty;
          if (isArtilleryItem(def)) artilleryQty += entry.qty;
        }

        expect(counts.common).toBe(pack.nbCommon);
        expect(counts.uncommon).toBe(pack.nbUncommon);
        expect(counts.rare).toBe(pack.nbRare);
        expect(counts.legendary).toBe(pack.nbLegendary);
        expect(artilleryQty).toBeLessThanOrEqual(MAX_ARTILLERY_PER_PACK);
      }
    }
  });

  it('rotates distinct Daily and Weekly packs and deducts gold / credits inventory on purchase', () => {
    for (let m = 0; m < 12; m += 1) {
      const { dailyPack, weeklyPack } = getTodaySpecialPacks(new Date(2026, m, 15));
      expect(dailyPack.id).not.toBe(weeklyPack.id);
      expect(getBoosterPackById(dailyPack.id)).toBeDefined();
      expect(getBoosterPackById(weeklyPack.id)).toBeDefined();
    }

    const mgr = new CampaignManager();
    const save = mgr.getSave();
    expect(mgr.buyBoosterPack('prime_stone_booster').ok).toBe(false);

    save.gold = 15000;
    const richMgr = new CampaignManager(save);
    const steelRes = richMgr.buyBoosterPack('expansion1_steel_starter', createSeededRng(42));
    expect(steelRes.ok).toBe(true);
    expect(richMgr.getSave().gold).toBe(15000 - 7900);
    const inv = richMgr.getSave().inventory;
    for (const item of steelRes.items!) {
      expect(inv[item.itemId]).toBeGreaterThanOrEqual(item.qty);
    }

    const dailyRes = richMgr.buyBoosterPack('daily_behemoth');
    expect(dailyRes.ok).toBe(true);
    expect(dailyRes.items).toEqual([{ itemId: 'crt_steam_behemot', qty: 1 }]);
    expect(richMgr.getSave().gold).toBe(15000 - 7900 - 6000);
    expect(richMgr.getSave().inventory.crt_steam_behemot).toBe(1);
  });
});
