import type { CampaignSaveV2 } from '../../shared/types';
import { ensureArenaState } from './ArenaManager';
import { CampaignManager, createInitialSaveV2 } from './CampaignManager';
import { ensureChapterProgress, syncLegacyHighestStage } from './CampaignProgressHelper';
import { ensureSaveFlagState } from './FlagManager';
import { ensureSaveArmies, getActiveArmy } from './SquadGridPlacer';

const SAVE_KEY = 'battlecry_aom_v2_save';

export class SaveManager {
  public static load(): CampaignManager {
    if (typeof window === 'undefined' || !window.localStorage) {
      return new CampaignManager(createInitialSaveV2());
    }
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return new CampaignManager(createInitialSaveV2());
      const parsed = JSON.parse(raw) as Partial<CampaignSaveV2>;
      if (
        parsed.version !== 2 ||
        typeof parsed.gold !== 'number' ||
        !Array.isArray(parsed.units) ||
        !Array.isArray(parsed.squadSpeeds)
      ) {
        return new CampaignManager(createInitialSaveV2());
      }
      const hydrated: CampaignSaveV2 = {
        version: 2,
        gold: parsed.gold,
        highestUnlockedStage: Math.max(1, parsed.highestUnlockedStage ?? 1),
        chapterUnlockedStage: parsed.chapterUnlockedStage,
        completedStages: Array.isArray(parsed.completedStages) ? parsed.completedStages : [],
        inventory: parsed.inventory ?? {},
        squadSpeeds: parsed.squadSpeeds.slice(0, 5),
        units: parsed.units,
        activeArmyIndex: parsed.activeArmyIndex,
        armies: parsed.armies,
        bestSurvivalWave: typeof parsed.bestSurvivalWave === 'number' ? Math.max(0, parsed.bestSurvivalWave) : 0,
        craftPoints: typeof parsed.craftPoints === 'number' ? parsed.craftPoints : 0,
        flag: parsed.flag,
        unlockedFlagIds: Array.isArray(parsed.unlockedFlagIds) ? parsed.unlockedFlagIds : undefined,
        playerName: typeof parsed.playerName === 'string' ? parsed.playerName : undefined,
        commanderRankId: typeof parsed.commanderRankId === 'number' ? parsed.commanderRankId : undefined,
        honorPoints: typeof parsed.honorPoints === 'number' ? parsed.honorPoints : undefined,
        armyPvpStats: Array.isArray(parsed.armyPvpStats) ? parsed.armyPvpStats : undefined,
        tournament: parsed.tournament,
        friends: Array.isArray(parsed.friends) ? parsed.friends : undefined,
        bestCoopSurvivalWave:
          typeof parsed.bestCoopSurvivalWave === 'number' ? Math.max(0, parsed.bestCoopSurvivalWave) : 0,
        shownTutorials: Array.isArray(parsed.shownTutorials) ? parsed.shownTutorials : undefined,
        dailyReward:
          parsed.dailyReward &&
          typeof parsed.dailyReward.lastClaimDate === 'string' &&
          typeof parsed.dailyReward.streakDay === 'number'
            ? parsed.dailyReward
            : undefined,
        cheatUnlimitedGold:
          typeof parsed.cheatUnlimitedGold === 'boolean' ? parsed.cheatUnlimitedGold : undefined,
      };
      ensureSaveArmies(hydrated);
      ensureChapterProgress(hydrated);
      ensureSaveFlagState(hydrated);
      ensureArenaState(hydrated);
      syncLegacyHighestStage(hydrated);
      hydrated.squadSpeeds = [...getActiveArmy(hydrated).squadSpeeds];
      return new CampaignManager(hydrated);
    } catch {
      return new CampaignManager(createInitialSaveV2());
    }
  }

  public static save(manager: CampaignManager): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(manager.getSave()));
    } catch {
      // Ignore storage errors
    }
  }

  public static hasSave(): boolean {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    return window.localStorage.getItem(SAVE_KEY) !== null;
  }

  public static clear(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(SAVE_KEY);
  }
}
