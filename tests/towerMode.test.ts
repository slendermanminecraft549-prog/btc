import { describe, expect, it } from 'vitest';
import { getTowerFloorPointCap } from '../src/data/tower.data';
import { createInitialSaveV2 } from '../src/simulation/economy/CampaignManager';
import { applyArenaBattleOutcome } from '../src/simulation/economy/ArenaManager';
import {
  buildTowerRewardPack,
  getTowerFloorOpponent,
  getTowerUnlockedFloor,
} from '../src/simulation/economy/TowerManager';

describe('Challenge Tower Mode (Tháp Thử Thách)', () => {
  it('scales enemy point cap unboundedly by floor * 100', () => {
    expect(getTowerFloorPointCap(1)).toBe(100);
    expect(getTowerFloorPointCap(2)).toBe(200);
    expect(getTowerFloorPointCap(5)).toBe(500);
    expect(getTowerFloorPointCap(10)).toBe(1000);
    expect(getTowerFloorPointCap(11)).toBe(1100);
    expect(getTowerFloorPointCap(25)).toBe(2500);
  });

  it('generates fixed deterministic enemy formations within the floor point cap', () => {
    for (let floor = 1; floor <= 15; floor += 1) {
      const cap = getTowerFloorPointCap(floor);
      const oppA = getTowerFloorOpponent(floor);
      const oppB = getTowerFloorOpponent(floor);

      expect(oppA.pointCap).toBe(cap);
      expect(oppA.totalPoints).toBeGreaterThan(0);
      expect(oppA.totalPoints).toBeLessThanOrEqual(cap);
      expect(oppA.units.length).toBeGreaterThan(0);
      expect(oppA.units).toEqual(oppB.units);
      expect(oppA.preset).toEqual(oppB.preset);
    }
  });

  it('grants gold = points and a card pack worth points * 10 on victory', () => {
    const save = createInitialSaveV2();
    const startGold = save.gold;
    const opp = getTowerFloorOpponent(1);
    const expectedPts = opp.totalPoints;

    expect(getTowerUnlockedFloor(save)).toBe(1);

    const res = applyArenaBattleOutcome(
      save,
      {
        kind: 'tower',
        returnPanel: 'tower',
        playerArmyIndex: 0,
        towerFloor: 1,
        opponent: opp,
      },
      'victory',
      undefined,
      () => 0.42,
    );

    expect(res.goldEarned).toBe(expectedPts);
    expect(save.gold).toBe(startGold + expectedPts);
    expect(save.towerHighestFloor).toBe(1);
    expect(getTowerUnlockedFloor(save)).toBe(2);
    expect(res.towerReward).not.toBeNull();
    expect(res.towerReward?.packValue).toBe(expectedPts * 10);
    expect(res.towerReward?.items.length).toBeGreaterThan(0);

    for (const item of res.towerReward!.items) {
      expect(save.inventory[item.itemId] ?? 0).toBeGreaterThanOrEqual(item.qty);
    }

    // Replaying an already-cleared floor grants no rewards
    const goldAfterFirst = save.gold;
    const invSnapshot = { ...save.inventory };
    const replayRes = applyArenaBattleOutcome(
      save,
      {
        kind: 'tower',
        returnPanel: 'tower',
        playerArmyIndex: 0,
        towerFloor: 1,
        opponent: opp,
      },
      'victory',
      undefined,
      () => 0.42,
    );
    expect(replayRes.goldEarned).toBe(0);
    expect(replayRes.towerReward).toBeNull();
    expect(save.gold).toBe(goldAfterFirst);
    expect(save.inventory).toEqual(invSnapshot);
  });

  it('does not unlock next floor or grant tower pack on defeat', () => {
    const save = createInitialSaveV2();
    const opp = getTowerFloorOpponent(1);
    const res = applyArenaBattleOutcome(
      save,
      {
        kind: 'tower',
        returnPanel: 'tower',
        playerArmyIndex: 0,
        towerFloor: 1,
        opponent: opp,
      },
      'defeat',
    );

    expect(res.goldEarned).toBe(0);
    expect(res.towerReward).toBeNull();
    expect(save.towerHighestFloor).toBe(0);
  });

  it('scales booster pack rarity up to gold booster tier at 1000 points (10,000 G)', () => {
    const pack100 = buildTowerRewardPack(100, 1);
    expect(pack100.cost).toBe(1000);
    expect(pack100.nbLegendary).toBe(0);

    const pack1000 = buildTowerRewardPack(1000, 10);
    expect(pack1000.cost).toBe(10000);
    expect(pack1000.nbLegendary).toBe(1);
    expect(pack1000.nbRare).toBe(4);
    expect(pack1000.nbUncommon).toBe(10);

    const pack2000 = buildTowerRewardPack(2000, 20);
    expect(pack2000.cost).toBe(20000);
    expect(pack2000.nbLegendary).toBe(2);
    expect(pack2000.nbRare).toBe(8);
    expect(pack2000.nbUncommon).toBe(20);
  });
});
