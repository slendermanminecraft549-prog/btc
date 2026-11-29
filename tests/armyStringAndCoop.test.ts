import { describe, expect, it } from 'vitest';
import {
  CURATED_ARMY_TEMPLATES,
  SWF_ANGELIC_SQUAD_STRING,
  SWF_DEATH_KNIGHTS_STRING,
} from '../src/data/swfSampleArmies.data';
import { RoundSimulation } from '../src/simulation/RoundSimulation';
import { SurvivalSimulation } from '../src/simulation/SurvivalSimulation';
import {
  computePresetTotalPoints,
  decodeArmyString,
  encodeArmyString,
} from '../src/simulation/economy/ArmyStringCodec';
import { CampaignManager } from '../src/simulation/economy/CampaignManager';
import {
  addFriendFromString,
  computeFriendBattleGold,
  ensureFriendsState,
  getFriendDecodedArmy,
  removeFriendById,
} from '../src/simulation/economy/FriendManager';
import {
  buildOpponentFromRawString,
  pickPvpOpponent,
} from '../src/simulation/economy/OpponentGenerator';
import { buildSurvivalCoopDeployPlan } from '../src/simulation/squads/SurvivalCoopHelper';
import { computeUnitPointCost, ensureSaveArmies, getActiveArmy } from '../src/simulation/economy/SquadGridPlacer';

describe('SWF 1:1 Army Strings, PvP Opponents, Friends & Survival Co-op', () => {
  it('round-trips BC2 army strings and decodes original SWF [A]/[U]/[S] & * progress strings', () => {
    const save = new CampaignManager().getSave();
    ensureSaveArmies(save);
    const preset = getActiveArmy(save);
    const encoded = encodeArmyString(preset, save.units, 1000, 'Arthur');
    expect(encoded.startsWith('BC2:')).toBe(true);

    const decoded = decodeArmyString(encoded);
    expect(decoded).not.toBeNull();
    expect(decoded?.ownerName).toBe('Arthur');
    expect(decoded?.units.length).toBeGreaterThan(0);
    expect(decoded?.totalPoints).toBe(computePresetTotalPoints(preset, save.units));

    // Decode exact SWF MiscConstants ARMY strings (Angelic Squad & Death Knights)
    const angels = decodeArmyString(SWF_ANGELIC_SQUAD_STRING);
    expect(angels?.format).toBe('swf_army');
    expect(angels?.armyName).toBe('Angelic Squad');
    expect(angels?.units.some((u) => u.loadout.creatureId === 'crt_celestial')).toBe(true);
    expect(angels?.preset.squads[0].length).toBe(7);

    const knights = decodeArmyString(SWF_DEATH_KNIGHTS_STRING);
    expect(knights?.format).toBe('swf_army');
    expect(knights?.armyName).toBe('Death Knights');
    expect(knights?.preset.squadSpeeds[0]).toBe('FAST');

    // Decode multi-army '*' full progress format
    const fullSaveStr = `${SWF_ANGELIC_SQUAD_STRING}*${SWF_DEATH_KNIGHTS_STRING}`;
    const progress = decodeArmyString(fullSaveStr);
    expect(progress?.format).toBe('swf_progress');
    expect(progress?.allArmies?.length).toBe(2);
    expect(buildOpponentFromRawString(fullSaveStr, 1)?.name).toBe('Death Knights');
  });

  it('validates all curated templates and generates rank-matched 500p & 1000p PvP opponents', () => {
    expect(CURATED_ARMY_TEMPLATES.length).toBeGreaterThanOrEqual(6);
    for (const rank of [1, 5, 10, 15, 20]) {
      const opp500 = pickPvpOpponent(rank, 500, () => 0.7);
      expect(opp500.pointCap).toBe(500);
      expect(opp500.totalPoints).toBeLessThanOrEqual(500);
      expect(opp500.units.length).toBeGreaterThan(0);
      expect(opp500.name).not.toBe('Enter Army Name');

      const opp1000 = pickPvpOpponent(rank, 1000, () => 0.1);
      expect(opp1000.pointCap).toBe(1000);
      expect(opp1000.totalPoints).toBeLessThanOrEqual(1000);
      expect(opp1000.units.length).toBeGreaterThan(0);
      expect(opp1000.name).not.toBe('Enter Army Name');
    }
  });

  it('manages local friend list via Army String and builds 500p / 1000p friend armies', () => {
    const save = new CampaignManager().getSave();
    const list = ensureFriendsState(save);
    expect(list.length).toBeGreaterThanOrEqual(3);

    const addBad = addFriendFromString(save, 'Bob', 'invalid');
    expect(addBad.ok).toBe(false);

    const addOk = addFriendFromString(save, 'Archangel', SWF_ANGELIC_SQUAD_STRING);
    expect(addOk.ok).toBe(true);
    if (addOk.ok) {
      const f1000 = getFriendDecodedArmy(addOk.friend, 1000);
      expect(f1000?.ownerName).toBe('Archangel');
      expect(f1000?.units.length).toBeGreaterThan(0);

      const f500 = getFriendDecodedArmy(addOk.friend, 500);
      expect(f500?.totalPoints).toBeLessThanOrEqual(500);

      expect(removeFriendById(save, addOk.friend.id)).toBe(true);
    }
    expect(computeFriendBattleGold('victory')).toBe(200);
    expect(computeFriendBattleGold('defeat')).toBe(100);
  });

  it('merges FrontRow / BackRow Co-op 500p armies into squads 1..4 leaving squad 0 empty and runs simulations', () => {
    const mgr = new CampaignManager();
    const save = mgr.getSave();
    ensureSaveArmies(save);
    const army5 = save.armies![4];
    const u0 = save.units[0];
    // Guarantee non-empty Army 5 squad 2 & 3 respecting 500p cap
    const unitCost = computeUnitPointCost(u0.loadout);
    expect(unitCost * 2).toBeLessThanOrEqual(500);
    army5.squads = [[], [], [{ unitId: u0.id, col: 2, row: 1 }], [{ unitId: u0.id, col: 0, row: 4 }], []];
    army5.squadSpeeds = ['HOLD', 'HOLD', 'FAST', 'SLOW', 'HOLD'];

    const friend = ensureFriendsState(save)[0];
    const partner500 = getFriendDecodedArmy(friend, 500)!;

    const frontPlan = buildSurvivalCoopDeployPlan(save, partner500, 'front');
    expect(frontPlan.entries.some((e) => e.squadIndex === 0)).toBe(false);
    expect(frontPlan.entries.some((e) => e.squadIndex === 1 && e.entryId.startsWith('coop_p'))).toBe(true);
    expect(frontPlan.entries.some((e) => (e.squadIndex === 3 || e.squadIndex === 4) && e.entryId.startsWith('coop_f'))).toBe(true);

    const backPlan = buildSurvivalCoopDeployPlan(save, partner500, 'back');
    expect(backPlan.entries.some((e) => (e.squadIndex === 1 || e.squadIndex === 2) && e.entryId.startsWith('coop_f'))).toBe(true);
    expect(backPlan.entries.some((e) => e.squadIndex === 3 && e.entryId.startsWith('coop_p'))).toBe(true);

    // Run PvP RoundSimulation against decoded SWF opponent
    const opp = buildOpponentFromRawString(SWF_DEATH_KNIGHTS_STRING)!;
    const pvpSim = new RoundSimulation(save, { opponent: opp, playerArmyIndex: 0 });
    expect(pvpSim.getSnapshot().playerTotal).toBeGreaterThan(0);
    expect(pvpSim.getSnapshot().enemyTotal).toBeGreaterThan(0);
    pvpSim.startBattle();
    for (let i = 0; i < 60; i += 1) pvpSim.step(0.1);
    expect(pvpSim.getSnapshot().elapsedSec).toBeGreaterThanOrEqual(1);
    expect(pvpSim.getSnapshot().phase).not.toBe('ready');

    // Run SurvivalSimulation with Co-op merged plan
    const coopSim = new SurvivalSimulation(save, 'standard20', () => 0, frontPlan);
    expect(coopSim.army1.isSurvival).toBe(true);
    expect(coopSim.getSnapshot().playerTotal).toBe(frontPlan.entries.length);
  });
});
