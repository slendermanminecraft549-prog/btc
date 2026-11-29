import { describe, expect, it } from 'vitest';
import { ACT1_STAGES } from '../src/data/act1.data';
import { BattleEventBus } from '../src/shared/events';
import { RoundSimulation } from '../src/simulation/RoundSimulation';
import { resolveMultiTypeDamage } from '../src/simulation/combat/DamageFormula';
import { ProjectileSim } from '../src/simulation/combat/ProjectileSim';
import { applyBattleStartEffects, processTurnTimedEffects, syncDynamicChargeAuras } from '../src/simulation/combat/StartAndTimedEffects';
import { lockTargetsForNewTurn, resolveSimultaneousTurnAttacks } from '../src/simulation/combat/TurnCombatResolver';
import { CampaignManager } from '../src/simulation/economy/CampaignManager';
import { computeUnitPointCost, isArmySlotUnlocked } from '../src/simulation/economy/SquadGridPlacer';
import { BattleGrid } from '../src/simulation/squads/BattleGrid';
import { computeUnitStats, sanitizeLoadout } from '../src/simulation/units/EquipmentStats';
import { GridActor } from '../src/simulation/units/GridActor';

describe('Battle Cry: Age of Myths SWF Items, Damage Formula & Special Effects', () => {
  it('computes exact SWF XML stats, Value points, cast-time floor (2s), and standalone Artillery stats', () => {
    const cleanBow = sanitizeLoadout({
      creatureId: 'crt_human',
      weaponId: 'wpn_shortbow',
      shieldId: 'shd_wooden',
      armorId: 'arm_leather',
      specialId: null,
    });
    expect(cleanBow.shieldId).toBeNull();

    const fireblastWizard = computeUnitStats({
      creatureId: 'crt_human_wizard',
      weaponId: 'wpn_inferno_staff',
      shieldId: 'shd_wooden',
      armorId: 'arm_wizard_robe',
      specialId: 'spc_quick_ring',
    });
    expect(fireblastWizard.isCaster).toBe(true);
    expect(fireblastWizard.castingTimeSec).toBe(14);
    expect(fireblastWizard.maxDef).toBe(3);
    expect(fireblastWizard.pointValue).toBe(68);

    const fastFireStaff = computeUnitStats({
      creatureId: 'crt_human_wizard',
      weaponId: 'wpn_fire_staff',
      shieldId: null,
      armorId: 'arm_wizard_robe',
      specialId: 'spc_quick_ring',
    });
    expect(fastFireStaff.castingTimeSec).toBe(2);
    expect(fastFireStaff.rangeCases).toBe(12);

    const ballistaStats = computeUnitStats({
      creatureId: 'crt_human',
      weaponId: 'wpn_ballista',
      shieldId: null,
      armorId: null,
      specialId: null,
    });
    expect(ballistaStats.maxDef).toBe(12);
    expect(ballistaStats.caseWidth).toBe(3);
    expect(ballistaStats.caseHeight).toBe(1);
    expect(ballistaStats.pointValue).toBe(50);

    expect(
      computeUnitPointCost({
        creatureId: 'crt_human',
        weaponId: 'wpn_pike',
        shieldId: null,
        armorId: 'arm_leather',
        specialId: null,
      }),
    ).toBe(18);
  });

  it('resolves SWF negative resistances only on matching attack types and 0.5 chip damage on full block', () => {
    const events = new BattleEventBus();
    const undead = new GridActor({
      id: 'u1',
      unitEntryId: 'e1',
      team: 'enemy',
      squadIndex: 0,
      speed: 'HOLD',
      loadout: { creatureId: 'crt_undead', weaponId: null, shieldId: null, armorId: null, specialId: null },
      col: 10,
      row: 0,
      bonusDef: 0,
    });
    expect(resolveMultiTypeDamage({ attacks: { slash: 2 }, target: undead, events }).totalDamage).toBe(2);

    const undead2 = new GridActor({
      id: 'u2',
      unitEntryId: 'e1',
      team: 'enemy',
      squadIndex: 0,
      speed: 'HOLD',
      loadout: { creatureId: 'crt_undead', weaponId: null, shieldId: null, armorId: null, specialId: null },
      col: 10,
      row: 1,
      bonusDef: 0,
    });
    expect(resolveMultiTypeDamage({ attacks: { blunt: 1 }, target: undead2, events }).totalDamage).toBe(2);
    expect(resolveMultiTypeDamage({ attacks: { pierce: 1 }, target: undead2, events }).totalDamage).toBe(0.5);
  });

  it('triggers Bolt Hammer every 2nd attack, Saint Blade squad +1 DEF on kill, and Golem 20s death', () => {
    const grid = new BattleGrid();
    const events = new BattleEventBus();
    const projectiles = new ProjectileSim();
    const hammerman = new GridActor({
      id: 'p_bolt',
      unitEntryId: 'bolt',
      team: 'player',
      squadIndex: 0,
      speed: 'HOLD',
      loadout: { creatureId: 'crt_human', weaponId: 'wpn_thunder_lance', shieldId: null, armorId: null, specialId: null },
      col: 10,
      row: 0,
      bonusDef: 0,
    });
    const frontOrc = new GridActor({
      id: 'e_front',
      unitEntryId: 'e1',
      team: 'enemy',
      squadIndex: 0,
      speed: 'HOLD',
      loadout: { creatureId: 'crt_orc', weaponId: null, shieldId: 'shd_tower', armorId: 'arm_knight_plate', specialId: null },
      col: 11,
      row: 0,
      bonusDef: 20,
    });
    const backHuman = new GridActor({
      id: 'e_back',
      unitEntryId: 'e2',
      team: 'enemy',
      squadIndex: 0,
      speed: 'HOLD',
      loadout: { creatureId: 'crt_human', weaponId: null, shieldId: 'shd_wooden', armorId: null, specialId: null },
      col: 13,
      row: 0,
      bonusDef: 0,
    });
    grid.place(hammerman);
    grid.place(frontOrc);
    grid.place(backHuman);
    const actors = [hammerman, frontOrc, backHuman];

    hammerman.canAttackThisTurn = true;
    hammerman.focusTargetId = frontOrc.id;
    resolveSimultaneousTurnAttacks({ actors, grid, projectiles, events });
    expect(backHuman.def).toBe(6);

    hammerman.canAttackThisTurn = true;
    hammerman.focusTargetId = frontOrc.id;
    resolveSimultaneousTurnAttacks({ actors, grid, projectiles, events });
    expect(backHuman.def).toBe(4);

    const campaign = new CampaignManager();
    const save = campaign.getSave();
    save.armies = undefined;
    save.units = [
      {
        id: 'p_saint',
        name: 'Saint Knight',
        loadout: {
          creatureId: 'crt_human',
          weaponId: 'wpn_soul_blade',
          shieldId: 'shd_wooden',
          armorId: null,
          specialId: 'spc_fire_charm',
        },
        quantity: 2,
        squadIndex: 0,
        rowPreference: 0,
        colPreference: 2,
      },
      {
        id: 'p_golem',
        name: 'Summoned Golem',
        loadout: { creatureId: 'crt_construct', weaponId: null, shieldId: null, armorId: null, specialId: null },
        quantity: 1,
        squadIndex: 4,
        rowPreference: 5,
        colPreference: 0,
      },
    ];
    save.squadSpeeds = ['SLOW', 'HOLD', 'HOLD', 'HOLD', 'HOLD'];

    const sim = new RoundSimulation(save, {
      ...ACT1_STAGES[0],
      enemyArmy: undefined,
      enemies: [
        {
          name: 'Weak Vermin',
          squadIndex: 0,
          speed: 'FAST',
          quantity: 1,
          loadout: { creatureId: 'crt_vermin', weaponId: 'wpn_dagger', shieldId: null, armorId: null, specialId: null },
        },
        {
          name: 'Distant Anchor',
          squadIndex: 4,
          speed: 'HOLD',
          quantity: 6,
          loadout: { creatureId: 'crt_human', weaponId: null, shieldId: 'shd_tower', armorId: 'arm_knight_plate', specialId: null },
        },
      ],
    });
    sim.startBattle();
    const saintIds = sim.getSnapshot().actors.filter((a) => a.unitEntryId === 'p_saint').map((a) => a.id);
    expect(saintIds.length).toBe(2);

    for (let i = 0; i < 65; i += 1) sim.step(0.1);
    for (const id of saintIds) {
      expect(sim.getSnapshot().actors.find((a) => a.id === id)?.maxDef).toBe(7);
    }

    for (let i = 0; i < 145; i += 1) sim.step(0.1);
    const after21s = sim.getSnapshot();
    expect(after21s.phase).toBe('running');
    expect(after21s.actors.find((a) => a.unitEntryId === 'p_golem')?.alive).toBe(false);
  });

  it('applies pierceBehindCases in melee/ranged, executes regenDefPer10Sec without double-heal, and locks army slots 2..5 in Act 1', () => {
    // 1. pierceBehindCases (melee + ProjectileSim)
    const grid = new BattleGrid();
    const events = new BattleEventBus();
    const projectiles = new ProjectileSim();
    const piercer = new GridActor({
      id: 'p_pierce', unitEntryId: 'p1', team: 'player', squadIndex: 0, speed: 'HOLD',
      loadout: { creatureId: 'crt_human', weaponId: 'wpn_shortsword', shieldId: null, armorId: null, specialId: null },
      col: 10, row: 0, bonusDef: 0,
    });
    piercer.stats.pierceBehindCases = 1;
    const e1 = new GridActor({
      id: 'e1', unitEntryId: 'e1', team: 'enemy', squadIndex: 0, speed: 'HOLD',
      loadout: { creatureId: 'crt_human', weaponId: null, shieldId: null, armorId: null, specialId: null },
      col: 11, row: 0, bonusDef: 0,
    });
    const e2 = new GridActor({
      id: 'e2', unitEntryId: 'e2', team: 'enemy', squadIndex: 0, speed: 'HOLD',
      loadout: { creatureId: 'crt_human', weaponId: null, shieldId: null, armorId: null, specialId: null },
      col: 12, row: 0, bonusDef: 0,
    });
    const actors = [piercer, e1, e2];
    for (const a of actors) grid.place(a);
    lockTargetsForNewTurn(actors, grid);
    resolveSimultaneousTurnAttacks({ actors, grid, projectiles, events });
    expect(e1.def).toBeLessThan(e1.maxDef);
    expect(e2.def).toBeLessThan(e2.maxDef);

    // Ranged pierceBehindCases
    const e2Before = e2.def;
    projectiles.spawn({
      ownerId: piercer.id, team: 'player', visual: 'arrow',
      startX: 0, startY: 0, targetX: 10, targetY: 0,
      targetCol: e1.col, targetRow: e1.row, targetActorId: e1.id,
      attacks: { pierce: 1 }, pierceBehindCases: 1,
    });
    projectiles.update(1, actors, grid, events);
    expect(e2.def).toBeLessThan(e2Before);

    // 2. regenDefPer10Sec standalone & non-double-heal
    const regenActor = new GridActor({
      id: 'p_reg', unitEntryId: 'p2', team: 'player', squadIndex: 0, speed: 'HOLD',
      loadout: { creatureId: 'crt_human', weaponId: null, shieldId: null, armorId: 'arm_platearmor', specialId: null },
      col: 5, row: 2, bonusDef: 0,
    });
    regenActor.stats.regenDefPer10Sec = 2;
    regenActor.def = 3;
    for (let t = 0; t < 10; t += 1) {
      processTurnTimedEffects({ actors: [regenActor], grid: new BattleGrid(), events });
    }
    expect(regenActor.def).toBe(5);

    const charmActor = new GridActor({
      id: 'p_charm', unitEntryId: 'p3', team: 'player', squadIndex: 0, speed: 'HOLD',
      loadout: { creatureId: 'crt_human', weaponId: null, shieldId: null, armorId: 'arm_platearmor', specialId: 'spc_fire_charm' },
      col: 6, row: 2, bonusDef: 0,
    });
    charmActor.def = 3;
    for (let t = 0; t < 10; t += 1) {
      processTurnTimedEffects({ actors: [charmActor], grid: new BattleGrid(), events });
    }
    expect(charmActor.def).toBe(4);

    // 3. Army slot locking in Act 1 vs Act 2+
    const mgr = new CampaignManager();
    const save = mgr.getSave();
    expect(isArmySlotUnlocked(save, 0)).toBe(true);
    expect(isArmySlotUnlocked(save, 1)).toBe(false);
    expect(isArmySlotUnlocked(save, 4)).toBe(false);
    mgr.selectArmyPreset(2);
    expect(save.activeArmyIndex).toBe(0);

    mgr.mutate((s) => { s.chapterUnlockedStage = { 1: 10, 2: 1, 3: 1 }; });
    expect(isArmySlotUnlocked(mgr.getSave(), 1)).toBe(true);
    expect(isArmySlotUnlocked(mgr.getSave(), 4)).toBe(true);
    mgr.selectArmyPreset(2);
    expect(mgr.getSave().activeArmyIndex).toBe(2);
  });

  it('applies Ultima Staff -10s cast aura dynamically (all units & reverts on death) and hits behind multi-cell targets', () => {
    const ultimaCaster = new GridActor({
      id: 'p_ult', unitEntryId: 'u1', team: 'player', squadIndex: 0, speed: 'HOLD',
      loadout: { creatureId: 'crt_human', weaponId: 'wpn_ultimastaff', shieldId: null, armorId: null, specialId: null },
      col: 2, row: 0, bonusDef: 0,
    });
    const allyFireMage = new GridActor({
      id: 'p_fire', unitEntryId: 'u2', team: 'player', squadIndex: 0, speed: 'HOLD',
      loadout: { creatureId: 'crt_human', weaponId: 'wpn_fire_staff', shieldId: null, armorId: null, specialId: null },
      col: 1, row: 0, bonusDef: 0,
    });
    const enemyMage = new GridActor({
      id: 'e_ice', unitEntryId: 'u3', team: 'enemy', squadIndex: 0, speed: 'HOLD',
      loadout: { creatureId: 'crt_human', weaponId: 'wpn_icespike_staff', shieldId: null, armorId: null, specialId: null },
      col: 20, row: 0, bonusDef: 0,
    });

    const actors = [ultimaCaster, allyFireMage, enemyMage];
    applyBattleStartEffects(actors);
    expect(ultimaCaster.maxChargeTurns).toBe(25);
    expect(allyFireMage.maxChargeTurns).toBe(2);
    expect(enemyMage.maxChargeTurns).toBe(10);

    // Stacking multiple Ultima Staffs + other cast-reduction & slowdown items
    const ultimaCaster2 = new GridActor({
      id: 'p_ult2', unitEntryId: 'u4', team: 'player', squadIndex: 0, speed: 'HOLD',
      loadout: { creatureId: 'crt_human', weaponId: 'wpn_ultimastaff', shieldId: null, armorId: 'arm_umentharmor', specialId: 'spc_luminaryring' },
      col: 3, row: 0, bonusDef: 0,
    });
    const stackedEnemy = new GridActor({
      id: 'e_anti', unitEntryId: 'u5', team: 'enemy', squadIndex: 0, speed: 'HOLD',
      loadout: { creatureId: 'crt_human', weaponId: 'wpn_fire_staff', shieldId: null, armorId: 'arm_umentharmor', specialId: 'spc_antimagicfield' },
      col: 21, row: 0, bonusDef: 0,
    });
    const stackedActors = [ultimaCaster, ultimaCaster2, enemyMage, stackedEnemy];
    applyBattleStartEffects(stackedActors);
    // Ultima1: 35 - 10 - 10 + 20 = 35; Ultima2: 35 - 20(own items) - 20(2xUltima) + 20(Anti-Magic) = 15
    expect(ultimaCaster.maxChargeTurns).toBe(35);
    expect(ultimaCaster2.maxChargeTurns).toBe(15);
    // enemyMage: 20 - 20(2xUltima) + 20(Anti-Magic) = 20
    expect(enemyMage.maxChargeTurns).toBe(20);
    // stackedEnemy: 10 - 10(Umenth's Plate) - 20(2xUltima) + 20(Anti-Magic) = 2 (unclamped 0 -> floor 2)
    expect(stackedEnemy.maxChargeTurns).toBe(2);

    // When Ultima Staff holder dies, dynamic aura reverts maxChargeTurns back to baseMaxChargeTurns
    ultimaCaster.applyDamage(999);
    syncDynamicChargeAuras(actors);
    expect(allyFireMage.maxChargeTurns).toBe(10);
    expect(enemyMage.maxChargeTurns).toBe(20);

    // Multi-cell behindCases check for Pyro Blade (2nd attack)
    const grid = new BattleGrid();
    const events = new BattleEventBus();
    const projectiles = new ProjectileSim();
    const pyro = new GridActor({
      id: 'p_pyro', unitEntryId: 'p4', team: 'player', squadIndex: 0, speed: 'HOLD',
      loadout: { creatureId: 'crt_human', weaponId: 'wpn_pyroblade', shieldId: null, armorId: null, specialId: null },
      col: 9, row: 1, bonusDef: 50,
    });
    const siegeTarget = new GridActor({
      id: 'e_bal', unitEntryId: 'e1', team: 'enemy', squadIndex: 0, speed: 'HOLD',
      loadout: { creatureId: 'crt_human', weaponId: 'wpn_ballista', shieldId: null, armorId: null, specialId: null },
      col: 10, row: 1, bonusDef: 100,
    });
    const behindEnemy = new GridActor({
      id: 'e_beh', unitEntryId: 'e2', team: 'enemy', squadIndex: 0, speed: 'HOLD',
      loadout: { creatureId: 'crt_human', weaponId: null, shieldId: null, armorId: null, specialId: null },
      col: 13, row: 1, bonusDef: 10,
    });
    grid.place(pyro);
    grid.place(siegeTarget);
    grid.place(behindEnemy);
    const meleeActors = [pyro, siegeTarget, behindEnemy];
    const beforeBehindDef = behindEnemy.def;
    for (let turn = 0; turn < 2; turn += 1) {
      pyro.beginTurn();
      lockTargetsForNewTurn(meleeActors, grid);
      resolveSimultaneousTurnAttacks({ actors: meleeActors, grid, projectiles, events });
    }
    expect(behindEnemy.def).toBe(beforeBehindDef - 3);
  });
});
