import { PRIME_DAILY_REWARD_PACK, type BoosterPackDef } from '../../data/boosters.data';
import type { CampaignSaveV2, StageRewardItem } from '../../shared/types';
import { openBoosterPack } from './BoosterOpener';
import { addInventoryItems } from './InventoryManager';

/** Exact SWF DailyRewardScreen 5-day reward cycle. */
export const DAILY_GOLD_TIERS: readonly number[] = [250, 500, 1000, 2000];
export const GRINDING_GOLD_REWARD = 200;
export const DEFEAT_CONSOLATION_GOLD = 100;

export interface DailyRewardClaimResult {
  claimed: boolean;
  day: number; // 1..5
  goldEarned: number;
  pack?: BoosterPackDef;
  itemsGranted: StageRewardItem[];
}

export function getLocalDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function canClaimDailyReward(
  save: CampaignSaveV2,
  dateKey: string = getLocalDateKey(),
): boolean {
  return save.dailyReward?.lastClaimDate !== dateKey;
}

export function getNextDailyStreakDay(save: CampaignSaveV2): number {
  const prev = save.dailyReward?.streakDay ?? 0;
  const next = prev + 1;
  return next > 5 || next < 1 ? 1 : next;
}

export function claimDailyReward(
  save: CampaignSaveV2,
  dateKey: string = getLocalDateKey(),
  rng: () => number = Math.random,
): DailyRewardClaimResult {
  if (!canClaimDailyReward(save, dateKey)) {
    return {
      claimed: false,
      day: save.dailyReward?.streakDay ?? 1,
      goldEarned: 0,
      itemsGranted: [],
    };
  }

  const day = getNextDailyStreakDay(save);
  save.dailyReward = { lastClaimDate: dateKey, streakDay: day };

  if (day <= 4) {
    const goldEarned = DAILY_GOLD_TIERS[day - 1] ?? 250;
    save.gold += goldEarned;
    return { claimed: true, day, goldEarned, itemsGranted: [] };
  }

  const itemsGranted = openBoosterPack(PRIME_DAILY_REWARD_PACK, rng);
  for (const item of itemsGranted) {
    addInventoryItems(save.inventory, item.itemId, item.qty);
  }
  return {
    claimed: true,
    day: 5,
    goldEarned: 0,
    pack: PRIME_DAILY_REWARD_PACK,
    itemsGranted,
  };
}
