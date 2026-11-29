import { ALL_EQUIPMENT } from '../../data/itemsExtra.data';
import type { CampaignSaveV2 } from '../../shared/types';
import { syncUnlockedFlags } from './FlagManager';

export const CHEAT_ITEM_QTY = 999;
export const CHEAT_GOLD_AMOUNT = 999_999_999;

export function grantAllItems999(save: CampaignSaveV2): number {
  let updated = 0;
  for (const item of ALL_EQUIPMENT) {
    if ((save.inventory[item.id] ?? 0) < CHEAT_ITEM_QTY) {
      save.inventory[item.id] = CHEAT_ITEM_QTY;
      updated++;
    }
  }
  syncUnlockedFlags(save);
  return updated;
}

export function toggleUnlimitedGold(save: CampaignSaveV2, force?: boolean): boolean {
  const next = force ?? !Boolean(save.cheatUnlimitedGold);
  save.cheatUnlimitedGold = next;
  if (next) {
    save.gold = CHEAT_GOLD_AMOUNT;
  } else if (save.gold >= CHEAT_GOLD_AMOUNT) {
    save.gold = 999_999;
  }
  return next;
}
