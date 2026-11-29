import { describe, expect, it } from 'vitest';
import { DEFAULT_STARTER_FLAG_IDS, FLAG_PARTS, getFlagPartsByLayer } from '../src/data/flags.data';
import { ALL_EQUIPMENT } from '../src/data/itemsExtra.data';
import { CampaignManager, createInitialSaveV2 } from '../src/simulation/economy/CampaignManager';
import {
  CRAFT_MAX_POINTS,
  getCraftPoolForTier,
  getCraftTierForPoints,
  getItemCraftValue,
} from '../src/simulation/economy/CraftManager';
import {
  createCampaignEnemyFlag,
  createDefaultFlag,
  ensureSaveFlagState,
  isFlagPartUnlocked,
  syncUnlockedFlags,
} from '../src/simulation/economy/FlagManager';

describe('SWF 1:1 Crafting (CraftView + CraftMeter) & Flag Designer (FlagManager + ModelFlagEnum)', () => {
  it('computes exact SWF craft point values and tier thresholds', () => {
    const common = ALL_EQUIPMENT.find((it) => it.rarity === 'common')!;
    const uncommon = ALL_EQUIPMENT.find((it) => it.rarity === 'uncommon')!;
    const rare = ALL_EQUIPMENT.find((it) => it.rarity === 'rare')!;
    const legendary = ALL_EQUIPMENT.find((it) => it.rarity === 'legendary')!;

    expect(getItemCraftValue(common)).toBe(75);
    expect(getItemCraftValue(uncommon)).toBe(400);
    expect(getItemCraftValue(rare)).toBe(2000);
    expect(getItemCraftValue(legendary)).toBe(3500);

    expect(getCraftTierForPoints(0)).toBeNull();
    expect(getCraftTierForPoints(99)).toBeNull();
    expect(getCraftTierForPoints(100)).toBe('common');
    expect(getCraftTierForPoints(999)).toBe('common');
    expect(getCraftTierForPoints(1000)).toBe('uncommon');
    expect(getCraftTierForPoints(6499)).toBe('uncommon');
    expect(getCraftTierForPoints(6500)).toBe('rare');
    expect(getCraftTierForPoints(9849)).toBe('rare');
    expect(getCraftTierForPoints(9850)).toBe('legendary');
    expect(getCraftTierForPoints(10000)).toBe('legendary');
  });

  it('consumes items into CraftMeter, caps at 10,000, crafts across all 3 sets, and resets meter', () => {
    const common = ALL_EQUIPMENT.find((it) => it.rarity === 'common')!;
    const legendary = ALL_EQUIPMENT.find((it) => it.rarity === 'legendary')!;

    const mgr = new CampaignManager();
    expect(mgr.craftFromMeter().ok).toBe(false);

    const save = mgr.getSave();
    save.inventory[common.id] = 3;
    save.inventory[legendary.id] = 5;
    const rich = new CampaignManager(save);

    expect(rich.consumeForCraft(common.id, 4).ok).toBe(false);
    const c1 = rich.consumeForCraft(common.id, 2);
    expect(c1.ok).toBe(true);
    expect(c1.pointsGained).toBe(150);
    expect(rich.getSave().craftPoints).toBe(150);
    expect(rich.getSave().inventory[common.id]).toBe(1);

    const craftedCommon = rich.craftFromMeter(() => 0.25);
    expect(craftedCommon.ok).toBe(true);
    expect(craftedCommon.tier).toBe('common');
    expect(craftedCommon.item?.rarity).toBe('common');
    expect(rich.getSave().craftPoints).toBe(0);

    const cLeg = rich.consumeForCraft(legendary.id, 4);
    expect(cLeg.ok).toBe(true);
    expect(rich.getSave().craftPoints).toBe(CRAFT_MAX_POINTS);
    expect(rich.consumeForCraft(common.id, 1).ok).toBe(false);

    expect(getCraftPoolForTier('legendary').some((it) => it.setType === 'mythic')).toBe(true);
    const craftedLeg = rich.craftFromMeter(() => 0.99);
    expect(craftedLeg.ok).toBe(true);
    expect(craftedLeg.tier).toBe('legendary');
    expect(craftedLeg.item?.rarity).toBe('legendary');
    expect(rich.getSave().craftPoints).toBe(0);
  });

  it('defines all 81 SWF flag parts (22 fond, 22 symbole2, 37 symbole1) and 28 starter unlocks', () => {
    expect(FLAG_PARTS.length).toBe(81);
    expect(getFlagPartsByLayer('fond').length).toBe(22);
    expect(getFlagPartsByLayer('symbole2').length).toBe(22);
    expect(getFlagPartsByLayer('symbole1').length).toBe(37);
    expect(DEFAULT_STARTER_FLAG_IDS.length).toBe(28);

    const save = createInitialSaveV2();
    expect(save.unlockedFlagIds?.length).toBe(28);
    expect(isFlagPartUnlocked(save, 0)).toBe(true);
    expect(isFlagPartUnlocked(save, 22)).toBe(true);
    expect(isFlagPartUnlocked(save, 44)).toBe(true);
    expect(isFlagPartUnlocked(save, 25)).toBe(false);
  });

  it('unlocks flag parts by progression, validates FlagManager saves, and builds enemy campaign flags', () => {
    const mgr = new CampaignManager();
    expect(mgr.savePlayerFlag({ ...createDefaultFlag(), symbole1Id: 25 }).ok).toBe(false);

    const save = mgr.getSave();
    save.completedStages = [1, 2, 3, 4];
    save.bestSurvivalWave = 8;
    const newly = syncUnlockedFlags(save);
    expect(newly).toContain(25);
    expect(newly).toContain(27);
    expect(newly).toContain(49);
    expect(newly).toContain(71);
    expect(newly).toContain(72);

    const updatedMgr = new CampaignManager(save);
    const customFlag = {
      fondId: 12,
      symbole2Id: 49,
      symbole1Id: 72,
      fondTint: '#b83232',
      symbole2Tint: '#d9a738',
      symbole1Tint: '#f5f2dc',
    };
    expect(updatedMgr.savePlayerFlag(customFlag).ok).toBe(true);
    expect(updatedMgr.getSave().flag).toEqual(customFlag);

    const legacy = createInitialSaveV2();
    delete legacy.flag;
    delete legacy.unlockedFlagIds;
    delete legacy.craftPoints;
    ensureSaveFlagState(legacy);
    const hydrated = legacy as ReturnType<typeof createInitialSaveV2>;
    expect(hydrated.craftPoints).toBe(0);
    expect(hydrated.flag).toEqual(createDefaultFlag());
    expect(hydrated.unlockedFlagIds?.length).toBe(28);

    const enemy1 = createCampaignEnemyFlag(1);
    const enemy2 = createCampaignEnemyFlag(2);
    expect(enemy1).toEqual(createCampaignEnemyFlag(1));
    expect(enemy1.fondId).not.toBe(enemy2.fondId);
  });
});
