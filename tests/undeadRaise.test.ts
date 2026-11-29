import { describe, expect, it } from 'vitest';
import { ACT1_STAGES } from '../src/data/act1.data';
import { RoundSimulation } from '../src/simulation/RoundSimulation';
import { CampaignManager } from '../src/simulation/economy/CampaignManager';

describe('SWF PushSummon Undead Raise Positioning & Anti-Deadlock', () => {
  it('spawns delayed enemy undead ahead of advancing player frontline when front enemy squad dies and rear squad remains', () => {
    const mgr = new CampaignManager();
    const save = mgr.getSave();
    save.armies = undefined;
    save.squadSpeeds = ['FAST', 'HOLD', 'HOLD', 'HOLD', 'HOLD'];
    save.units = [
      {
        id: 'p_fast_van',
        name: 'Fast Vanguard',
        loadout: {
          creatureId: 'crt_human',
          weaponId: 'wpn_broadsword',
          shieldId: 'shd_tower',
          armorId: 'arm_knight_plate',
          specialId: null,
        },
        quantity: 6,
        squadIndex: 0,
        rowPreference: 0,
        colPreference: 2,
      },
    ];

    const sim = new RoundSimulation(save, {
      ...ACT1_STAGES[0],
      enemyArmy: undefined,
      enemies: [
        {
          name: 'Enemy Undead Rider',
          squadIndex: 0,
          speed: 'FAST',
          quantity: 1,
          loadout: {
            creatureId: 'crt_orc',
            weaponId: 'wpn_dagger',
            shieldId: null,
            armorId: null,
            specialId: 'spc_undeadhorse', // 8s delayed raise
          },
        },
        {
          name: 'Enemy Rear Hold',
          squadIndex: 4,
          speed: 'HOLD',
          quantity: 3,
          loadout: {
            creatureId: 'crt_orc',
            weaponId: 'wpn_dagger',
            shieldId: 'shd_tower',
            armorId: 'arm_knight_plate',
            specialId: null,
          },
        },
      ],
    });

    sim.startBattle();
    let checkedRaise = false;
    let ticks = 0;
    while (sim.getSnapshot().phase === 'running' && ticks < 2400) {
      sim.step(1 / 30);
      ticks += 1;
      const snap = sim.getSnapshot();
      const raised = snap.actors.filter(
        (a) => a.team === 'enemy' && a.alive && a.unitEntryId === 'summoned_undead',
      );
      if (raised.length > 0 && !checkedRaise) {
        checkedRaise = true;
        const playerMaxFrontCol = Math.max(
          ...snap.actors.filter((a) => a.team === 'player' && a.alive).map((a) => a.col + a.caseWidth - 1),
        );
        for (const u of raised) {
          expect(u.col).toBeGreaterThan(playerMaxFrontCol);
        }
      }
    }

    expect(checkedRaise).toBe(true);
    expect(sim.getSnapshot().phase).toBe('victory');
  });

  it('ends immediately in victory when all living enemies die even with pending arm_immortalarmor raises', () => {
    const mgr = new CampaignManager();
    const save = mgr.getSave();
    save.armies = undefined;
    save.squadSpeeds = ['FAST', 'HOLD', 'HOLD', 'HOLD', 'HOLD'];
    save.units = [
      {
        id: 'p_fast_van',
        name: 'Fast Vanguard',
        loadout: {
          creatureId: 'crt_human',
          weaponId: 'wpn_broadsword',
          shieldId: 'shd_tower',
          armorId: 'arm_knight_plate',
          specialId: null,
        },
        quantity: 6,
        squadIndex: 0,
        rowPreference: 0,
        colPreference: 2,
      },
    ];

    const sim = new RoundSimulation(save, {
      ...ACT1_STAGES[0],
      enemyArmy: undefined,
      enemies: [
        {
          name: 'Enemy Immortal',
          squadIndex: 0,
          speed: 'FAST',
          quantity: 2,
          loadout: {
            creatureId: 'crt_undead',
            weaponId: 'wpn_dagger',
            shieldId: null,
            armorId: 'arm_immortalarmor', // 12s delayed raise wearing arm_immortalarmor
            specialId: null,
          },
        },
      ],
    });

    sim.startBattle();
    let ticks = 0;
    while (sim.getSnapshot().phase === 'running' && ticks < 1800) {
      sim.step(1 / 30);
      ticks += 1;
    }

    expect(sim.getSnapshot().phase).toBe('victory');
    // Should end promptly after the 2 living enemies die, not loop for 300s waiting on 12s immortal raises
    expect(sim.getSnapshot().elapsedSec).toBeLessThan(12);
    const raised = sim.getSnapshot().actors.filter(
      (a) => a.team === 'enemy' && a.unitEntryId === 'summoned_immortal_warrior',
    );
    expect(raised.length).toBe(0);
  });

  it('spawns player undead strictly on player side when Yasur Staff summons during enemy push', () => {
    const mgr = new CampaignManager();
    const save = mgr.getSave();
    save.armies = undefined;
    save.squadSpeeds = ['HOLD', 'HOLD', 'HOLD', 'HOLD', 'HOLD'];
    save.units = [
      {
        id: 'p_necro',
        name: 'Yasur Mage',
        loadout: {
          creatureId: 'crt_human_wizard',
          weaponId: 'wpn_yasurstaff',
          shieldId: null,
          armorId: 'arm_wizard_robe',
          specialId: 'spc_quick_ring',
        },
        quantity: 1,
        squadIndex: 2,
        rowPreference: 0,
        colPreference: 0,
      },
      {
        id: 'p_guard',
        name: 'Vanguard Tank',
        loadout: {
          creatureId: 'crt_human',
          weaponId: 'wpn_dagger',
          shieldId: 'shd_tower',
          armorId: 'arm_knight_plate',
          specialId: null,
        },
        quantity: 6,
        squadIndex: 0,
        rowPreference: 0,
        colPreference: 2,
      },
    ];

    const sim = new RoundSimulation(save, {
      ...ACT1_STAGES[0],
      enemyArmy: undefined,
      enemies: [
        {
          name: 'Armored Orc',
          squadIndex: 0,
          speed: 'FAST',
          quantity: 6,
          loadout: {
            creatureId: 'crt_orc',
            weaponId: 'wpn_broadsword',
            shieldId: 'shd_tower',
            armorId: 'arm_knight_plate',
            specialId: null,
          },
        },
      ],
    });

    sim.startBattle();
    let sawRaised = false;
    for (let i = 0; i < 1200 && sim.getSnapshot().phase === 'running'; i += 1) {
      sim.step(1 / 30);
      const snap = sim.getSnapshot();
      const raised = snap.actors.filter(
        (a) => a.team === 'player' && a.alive && a.unitEntryId === 'summoned_undead',
      );
      if (raised.length > 0 && !sawRaised) {
        sawRaised = true;
        const enemyMinCol = Math.min(
          ...snap.actors.filter((a) => a.team === 'enemy' && a.alive).map((a) => a.col),
        );
        for (const u of raised) {
          expect(u.col).toBeLessThan(enemyMinCol);
        }
      }
    }

    expect(sawRaised).toBe(true);
  });
});
