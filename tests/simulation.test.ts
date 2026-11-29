import { describe, expect, it } from 'vitest';
import { ACT1_STAGES, ALL_CAMPAIGN_STAGES, getAct1Stage } from '../src/data/act1.data';
import { RoundSimulation } from '../src/simulation/RoundSimulation';
import { SurvivalSimulation } from '../src/simulation/SurvivalSimulation';
import { MAX_CASES_PER_SQUAD } from '../src/simulation/economy/ArmyBuilder';
import { CampaignManager } from '../src/simulation/economy/CampaignManager';
import {
  getArmyMaxPoints,
  getAvailableUnitCount,
  getRemainingArmyPoints,
} from '../src/simulation/economy/SquadGridPlacer';
import { initialSquadPosition } from '../src/simulation/squads/BattleSquadSim';

describe('Battle Cry: Age of Myths Formation & Campaign Simulation', () => {
  it('conserves inventory quantities when creating, unassigning, and deleting custom units', () => {
    const campaign = new CampaignManager();
    const beforeHumans = campaign.getSave().inventory.crt_human;
    const beforeShields = campaign.getSave().inventory.shd_wooden;
    expect(MAX_CASES_PER_SQUAD).toBe(18);

    const created = campaign.saveUnit({
      name: 'Shield Guard',
      loadout: {
        creatureId: 'crt_human',
        weaponId: 'wpn_dagger',
        shieldId: 'shd_wooden',
        armorId: 'arm_leather',
        specialId: null,
      },
      quantity: 6,
      squadIndex: 1,
    });
    expect(created.ok).toBe(true);
    expect(campaign.getSave().inventory.crt_human ?? 0).toBe(beforeHumans - 6);
    expect(campaign.getSave().inventory.shd_wooden ?? 0).toBe(beforeShields - 6);

    expect(campaign.moveUnitSquad(created.unitId!, null).ok).toBe(true);
    expect(campaign.getSave().units.find((u) => u.id === created.unitId)?.squadIndex).toBeNull();

    expect(campaign.deleteUnit(created.unitId!)).toBe(true);
    expect(campaign.getSave().inventory.crt_human).toBe(beforeHumans);
    expect(campaign.getSave().inventory.shd_wooden).toBe(beforeShields);
  });

  it('supports SWF per-cell Squad placement, 3x1 Ballista metaShadow pickup, Army 1-5 presets, and exact 46x6 spawn', () => {
    const campaign = new CampaignManager();
    expect(getAvailableUnitCount(campaign.getSave(), 'unit_starter_pike')).toBe(0);
    expect(getRemainingArmyPoints(campaign.getSave())).toBe(1000 - 6 * 18);

    campaign.resetActiveArmy();
    expect(getAvailableUnitCount(campaign.getSave(), 'unit_starter_pike')).toBe(6);
    expect(getRemainingArmyPoints(campaign.getSave())).toBe(1000);

    expect(campaign.placeUnitCell(0, 'unit_starter_pike', 0, 4).ok).toBe(true);
    expect(campaign.placeUnitCell(2, 'unit_starter_pike', 2, 2).ok).toBe(true);
    expect(getAvailableUnitCount(campaign.getSave(), 'unit_starter_pike')).toBe(4);
    expect(campaign.placeUnitCell(0, 'unit_starter_pike', 0, 4).ok).toBe(false);

    const sim = new RoundSimulation(campaign.getSave(), ACT1_STAGES[0]);
    const pActors = sim.getSnapshot().actors.filter((a) => a.team === 'player');
    expect(pActors.map((a) => ({ sq: a.squadIndex, col: a.col, row: a.row }))).toEqual([
      { sq: 0, col: 18, row: 4 },
      { sq: 2, col: 12, row: 2 },
    ]);

    const initSave = campaign.getSave();
    initSave.inventory.wpn_ballista = 2;
    const siegeMgr = new CampaignManager(initSave);
    const bal = siegeMgr.saveUnit({
      name: 'Siege Ballista',
      loadout: { creatureId: 'crt_human', weaponId: 'wpn_ballista', shieldId: null, armorId: null, specialId: null },
      quantity: 2,
      squadIndex: null,
    });
    expect(bal.ok).toBe(true);
    expect(siegeMgr.placeUnitCell(1, bal.unitId!, 1, 0).ok).toBe(false);
    expect(siegeMgr.placeUnitCell(1, bal.unitId!, 2, 1).ok).toBe(true);
    expect(siegeMgr.placeUnitCell(1, 'unit_starter_pike', 0, 1).ok).toBe(false);
    expect(siegeMgr.removeUnitCell(1, 0, 1)?.unitId).toBe(bal.unitId);

    siegeMgr.mutate((s) => { s.chapterUnlockedStage = { 1: 10, 2: 1, 3: 1 }; });
    siegeMgr.selectArmyPreset(4);
    expect(getArmyMaxPoints(4)).toBe(500);
    expect(siegeMgr.placeUnitCell(0, 'unit_starter_pike', 2, 0).ok).toBe(false);
    expect(siegeMgr.placeUnitCell(2, 'unit_starter_pike', 2, 0).ok).toBe(true);
  });

  it('deploys 5 Squads at exact SWF 46x6 positions and completes Stage 1-1 Auto-Battle Victory', () => {
    expect([0, 1, 2, 3, 4].map((i) => initialSquadPosition('player', i))).toEqual([18, 14, 10, 6, 2]);
    expect([0, 1, 2, 3, 4].map((i) => initialSquadPosition('enemy', i))).toEqual([25, 29, 33, 37, 41]);

    const campaign = new CampaignManager();
    const sim = new RoundSimulation(campaign.getSave(), ACT1_STAGES[0]);
    sim.startBattle();
    let ticks = 0;
    while (sim.getSnapshot().phase === 'running' && ticks < 2400) {
      sim.step(1 / 30);
      ticks += 1;
    }
    expect(sim.getSnapshot().phase).toBe('victory');

    const grant = campaign.applyStageVictory(ACT1_STAGES[0]);
    expect(grant.firstClear).toBe(true);
    expect(ALL_CAMPAIGN_STAGES.length).toBe(48);
    expect(getAct1Stage(29).code).toBe('1-29');
    expect(getAct1Stage(38).code).toBe('2-9');
    expect(getAct1Stage(48).code).toBe('3-10');
  });

  it('promotes front HOLD enemy squads to SLOW immediately and advances smoothly without stop-go pauses', () => {
    const campaign = new CampaignManager();
    const save = campaign.getSave();
    save.armies = undefined;
    save.units = [
      {
        id: 'p_hold_anchor',
        name: 'Anchor',
        loadout: { creatureId: 'crt_human', weaponId: null, shieldId: 'shd_tower', armorId: 'arm_knight_plate', specialId: null },
        quantity: 2,
        squadIndex: 4,
        rowPreference: 0,
        colPreference: 0,
      },
    ];
    save.squadSpeeds = ['HOLD', 'HOLD', 'HOLD', 'HOLD', 'HOLD'];

    const sim = new RoundSimulation(save, {
      ...ACT1_STAGES[0],
      enemyArmy: undefined,
      enemies: [
        {
          name: 'Hold Front',
          squadIndex: 0,
          speed: 'HOLD',
          quantity: 1,
          loadout: { creatureId: 'crt_orc', weaponId: 'wpn_broadsword', shieldId: null, armorId: null, specialId: null },
        },
        {
          name: 'Hold Rear',
          squadIndex: 3,
          speed: 'HOLD',
          quantity: 1,
          loadout: { creatureId: 'crt_orc', weaponId: 'wpn_broadsword', shieldId: null, armorId: null, specialId: null },
        },
      ],
    });
    expect(sim.army2.squadQueue[0].speed).toBe('SLOW');
    sim.startBattle();

    const colsPerTurn: number[] = [];
    for (let turn = 0; turn < 5; turn += 1) {
      for (let i = 0; i < 60; i += 1) sim.step(1 / 60);
      const e = sim.getSnapshot().actors.find((a) => a.team === 'enemy' && a.unitEntryId === 'enemy_0');
      colsPerTurn.push(e!.col);
    }
    // Enemy front squad starts at col 25 (squadPos 25) and must step 1 col every single turn without pausing
    expect(colsPerTurn).toEqual([24, 23, 22, 21, 20]);

    // Survival Wave 1 with rng=0 picks a HOLD enemy army at squad 2 (col 35): must also promote & advance from Turn 1
    const surv = new SurvivalSimulation(save, 'standard20', () => 0);
    expect(surv.army2.squadQueue[0].speed).toBe('SLOW');
    surv.startBattle();
    const survCols: number[] = [];
    for (let turn = 0; turn < 4; turn += 1) {
      for (let i = 0; i < 60; i += 1) surv.step(1 / 60);
      const e = surv.getSnapshot().actors.find((a) => a.team === 'enemy');
      survCols.push(e!.col);
    }
    expect(survCols[0] - survCols[1]).toBe(1);
    expect(survCols[1] - survCols[2]).toBe(1);
    expect(survCols[2] - survCols[3]).toBe(1);
  });
});
