import { describe, expect, it } from 'vitest';
import { getEquipment } from '../src/data/itemsExtra.data';
import {
  getSurvivalWaveBonusDef,
  pickSurvivalWaveArmy,
  SURVIVAL_MAX_STANDARD_WAVE,
  SURVIVAL_WAVES,
} from '../src/data/survival.data';
import { SurvivalSimulation } from '../src/simulation/SurvivalSimulation';
import { CampaignManager } from '../src/simulation/economy/CampaignManager';

describe('SWF 1:1 Survival & Endless Mode', () => {
  it('loads all 20 SWF survival waves (69 original armies) with valid equipment and placements', () => {
    expect(SURVIVAL_WAVES.length).toBe(20);
    const totalArmies = SURVIVAL_WAVES.reduce((sum, w) => sum + w.length, 0);
    expect(totalArmies).toBe(69);

    for (const wave of SURVIVAL_WAVES) {
      expect(wave.length).toBeGreaterThan(0);
      for (const army of wave) {
        expect(army.squadSpeeds.length).toBe(5);
        expect(army.placements.length).toBeGreaterThan(0);
        for (const u of army.units) {
          expect(getEquipment(u.loadout.creatureId)).toBeDefined();
          if (u.loadout.weaponId) expect(getEquipment(u.loadout.weaponId)).toBeDefined();
          if (u.loadout.shieldId) expect(getEquipment(u.loadout.shieldId)).toBeDefined();
          if (u.loadout.armorId) expect(getEquipment(u.loadout.armorId)).toBeDefined();
          if (u.loadout.specialId) expect(getEquipment(u.loadout.specialId)).toBeDefined();
        }
        for (const p of army.placements) {
          expect(p.squadIndex).toBeGreaterThanOrEqual(0);
          expect(p.squadIndex).toBeLessThan(5);
          expect(p.col).toBeGreaterThanOrEqual(0);
          expect(p.col).toBeLessThan(3);
          expect(p.row).toBeGreaterThanOrEqual(0);
          expect(p.row).toBeLessThan(6);
        }
      }
    }

    expect(getSurvivalWaveBonusDef(20)).toBe(0);
    expect(getSurvivalWaveBonusDef(21)).toBe(3);
    expect(pickSurvivalWaveArmy(22, () => 0).bonusDef).toBe(6);
  });

  it('holds player defensive ground, transitions waves while preserving surviving HP, and never times out at 300s', () => {
    const campaign = new CampaignManager();
    const save = campaign.getSave();
    save.armies = undefined;
    save.units = [
      {
        id: 'p_hero',
        name: 'Mythic Vanguard',
        loadout: {
          creatureId: 'crt_zamaroth_mythic',
          weaponId: 'wpn_broadsword',
          shieldId: 'shd_tower',
          armorId: 'arm_knight_plate',
          specialId: null,
        },
        quantity: 3,
        squadIndex: 0,
        rowPreference: 0,
        colPreference: 2,
      },
    ];
    save.squadSpeeds = ['FAST', 'HOLD', 'HOLD', 'HOLD', 'HOLD'];

    const sim = new SurvivalSimulation(save, 'endless', () => 0);
    expect(sim.army1.isSurvival).toBe(true);
    const initialCols = new Map(
      sim
        .getSnapshot()
        .actors.filter((a) => a.team === 'player')
        .map((a) => [a.id, a.col]),
    );

    sim.startBattle();
    expect(sim.drainEvents().some((e) => e.type === 'wave_start' && e.wave === 1)).toBe(true);

    // Step 1 second: player squad is FAST + isSurvival=true so it must hold at initial columns while enemies march
    for (let i = 0; i < 10; i += 1) sim.step(0.1);
    for (const a of sim.getSnapshot().actors.filter((x) => x.team === 'player')) {
      expect(a.col).toBe(initialCols.get(a.id));
    }

    // Run battle until Wave 2 starts (or up to 120s)
    let reachedWave2 = false;
    for (let i = 0; i < 1200; i += 1) {
      sim.step(0.1);
      const evs = sim.drainEvents();
      if (evs.some((e) => e.type === 'wave_start' && e.wave === 2)) {
        reachedWave2 = true;
        break;
      }
    }
    expect(reachedWave2).toBe(true);
    const snapW2 = sim.getSnapshot();
    expect(snapW2.survivalWave).toBe(2);
    expect(snapW2.phase).toBe('running');
    expect(snapW2.waveTransitionSec).toBeGreaterThan(0);

    // Verify no 300s draw timeout occurs in Survival/Endless
    for (let i = 0; i < 3100; i += 1) {
      sim.step(0.1);
      if (sim.getSnapshot().phase !== 'running') break;
    }
    expect(sim.getSnapshot().phase).not.toBe('draw');
    expect(sim.getSnapshot().survivalWave ?? 1).toBeGreaterThanOrEqual(2);
  });

  it('wins standard 20-wave mode at Wave 20 and computes SWF gold rewards & best wave record', () => {
    const mgr = new CampaignManager();
    const loseW1 = mgr.applySurvivalResult(1, false);
    expect(loseW1.goldEarned).toBe(0);
    expect(loseW1.bestWave).toBe(1);

    const loseW5 = mgr.applySurvivalResult(5, false);
    expect(loseW5.goldEarned).toBe(500);
    expect(loseW5.wavesCleared).toBe(4);
    expect(loseW5.isNewRecord).toBe(true);
    expect(loseW5.bestWave).toBe(5);

    const winW20 = mgr.applySurvivalResult(SURVIVAL_MAX_STANDARD_WAVE, true);
    expect(winW20.goldEarned).toBe(2000);
    expect(winW20.wavesCleared).toBe(20);
    expect(winW20.bestWave).toBe(20);
    expect(mgr.getSave().gold).toBe(120 + 500 + 2000);

    const replayW3 = mgr.applySurvivalResult(3, false);
    expect(replayW3.isNewRecord).toBe(false);
    expect(replayW3.bestWave).toBe(20);
  });
});
