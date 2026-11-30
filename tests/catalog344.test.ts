import { describe, expect, it } from 'vitest';
import { ACT1_STAGES } from '../src/data/act1.data';
import { ALL_EQUIPMENT, getEquipment } from '../src/data/itemsExtra.data';
import { itemIconUrl } from '../src/rendering/SwfAssetCatalog';
import { RoundSimulation } from '../src/simulation/RoundSimulation';
import { DEMON_WARRIOR_LOADOUT } from '../src/simulation/combat/DeathAndSummonEffects';
import { CampaignManager } from '../src/simulation/economy/CampaignManager';
import { computeUnitStats } from '../src/simulation/units/EquipmentStats';

describe('Complete 344-Item SWF Catalog, SVG Assets & Advanced Mechanics', () => {
  it('contains all 344 authentic SWF items with unique IDs, exact slot counts, and valid visualFrame URLs', () => {
    expect(ALL_EQUIPMENT.length).toBe(344);
    expect(new Set(ALL_EQUIPMENT.map((i) => i.id)).size).toBe(344);
    expect(new Set(ALL_EQUIPMENT.map((i) => i.swfId)).size).toBe(344);

    expect(ALL_EQUIPMENT.filter((i) => i.slot === 'creature').length).toBe(44);
    expect(ALL_EQUIPMENT.filter((i) => i.slot === 'weapon').length).toBe(114);
    expect(ALL_EQUIPMENT.filter((i) => i.slot === 'shield').length).toBe(56);
    expect(ALL_EQUIPMENT.filter((i) => i.slot === 'armor').length).toBe(79);
    expect(ALL_EQUIPMENT.filter((i) => i.slot === 'special').length).toBe(51);

    for (const item of ALL_EQUIPMENT) {
      expect(item.visualFrame).toBeTypeOf('number');
      expect(item.visualFrame!).toBeGreaterThanOrEqual(0);
      expect(itemIconUrl(item.slot, item.visualFrame!)).toMatch(/^assets\/item_icons\/[a-z]+\/f\d{3}\.svg$/);
    }
  });

  it('supports Steam Behemoth 3x3 (9 cases), Cursed Ring DEF floor, and ShapeShifter / Misform race matching', () => {
    const behemoth = computeUnitStats({
      creatureId: 'crt_steam_behemot',
      weaponId: 'wpn_dagger',
      shieldId: 'shd_wooden',
      armorId: 'arm_leather',
      specialId: null,
    });
    expect(behemoth.isArtillery).toBe(true);
    expect(behemoth.caseWidth).toBe(3);
    expect(behemoth.caseHeight).toBe(3);
    expect(behemoth.maxDef).toBe(110);
    expect(behemoth.pointValue).toBe(150);
    expect(behemoth.splashCols).toBe(1);
    expect(behemoth.splashRows).toBe(3);

    const cursedVermin = computeUnitStats({
      creatureId: 'crt_vermin',
      weaponId: null,
      shieldId: null,
      armorId: null,
      specialId: 'spc_cursedring',
    });
    expect(cursedVermin.maxDef).toBe(1);

    // ShapeShifter counts as Imp & Fishman simultaneously!
    const shifter = computeUnitStats({
      creatureId: 'crt_shapeshifter',
      weaponId: 'wpn_seakingstaff',
      shieldId: null,
      armorId: 'arm_imparmor',
      specialId: null,
    });
    expect(shifter.maxDef).toBe(3 + 4 + 6);
    expect(shifter.castingTimeSec).toBe(20);
    expect(getEquipment('crt_misform_mythic')?.pointValue).toBe(12);
  });

  it('hatches Insectoid from Larva faster with Insectoid Queen Armor and triggers Cultist Robe + Yasur Ring + Yasur Mythic', () => {
    const campaign = new CampaignManager();
    const save = campaign.getSave();
    save.armies = undefined;
    save.units = [
      {
        id: 'p_cultist',
        name: 'Sacrificial Cultist',
        loadout: {
          creatureId: 'crt_vermin',
          weaponId: null,
          shieldId: null,
          armorId: 'arm_cultistrobe',
          specialId: null,
        },
        quantity: 1,
        squadIndex: 0,
        rowPreference: 0,
        colPreference: 2,
      },
      {
        id: 'p_yasur',
        name: 'Yasur Lord',
        loadout: {
          creatureId: 'crt_yasur_mythic',
          weaponId: null,
          shieldId: null,
          armorId: 'arm_insectoid_queen_armor',
          specialId: 'spc_yasurring',
        },
        quantity: 1,
        squadIndex: 4,
        rowPreference: 0,
        colPreference: 0,
      },
      {
        id: 'p_bug',
        name: 'Queen Larva',
        loadout: {
          creatureId: 'crt_insectoid',
          weaponId: null,
          shieldId: null,
          armorId: null,
          specialId: null,
        },
        quantity: 1,
        squadIndex: 4,
        rowPreference: 2,
        colPreference: 0,
      },
    ];
    save.squadSpeeds = ['FAST', 'HOLD', 'HOLD', 'HOLD', 'HOLD'];

    const sim = new RoundSimulation(save, {
      ...ACT1_STAGES[0],
      enemyArmy: undefined,
      enemies: [
        {
          name: 'Heavy Executioner',
          squadIndex: 0,
          speed: 'FAST',
          quantity: 1,
          loadout: {
            creatureId: 'crt_orc',
            weaponId: 'wpn_warhammer',
            shieldId: null,
            armorId: 'arm_knight_plate',
            specialId: null,
          },
        },
        {
          name: 'Back Anchor',
          squadIndex: 4,
          speed: 'HOLD',
          quantity: 4,
          loadout: {
            creatureId: 'crt_human',
            weaponId: null,
            shieldId: 'shd_tower',
            armorId: 'arm_knight_plate',
            specialId: null,
          },
        },
      ],
    });

    sim.startBattle();
    const initialBug = sim.getSnapshot().actors.find((a) => a.unitEntryId === 'p_bug');
    expect(initialBug?.isLarva).toBe(true);
    // Yasur starts with 1 base + 20 armor + 1 undead (himself) = 22 DEF
    expect(sim.getSnapshot().actors.find((a) => a.unitEntryId === 'p_yasur')?.maxDef).toBe(22);

    // Step 16s: Cultist dies on clash (~3s), 4s later Cultist Robe + Yasur's Ring raises 2 Undead, AND Larva (15s) hatches!
    for (let i = 0; i < 160; i += 1) sim.step(0.1);
    const snap = sim.getSnapshot();
    const summonedUndead = snap.actors.filter((a) => a.unitEntryId === 'summoned_undead');
    expect(summonedUndead.length).toBe(2);
    expect(snap.actors.find((a) => a.unitEntryId === 'p_yasur')?.maxDef).toBe(24);
    expect(snap.actors.find((a) => a.unitEntryId === 'p_bug')?.isLarva).toBe(false);
  });

  it('executes Magma Plate death explosion, Splinter of Oryth Demon Warrior morph, and 344-item Booster rolls', () => {
    const campaign = new CampaignManager();
    const save = campaign.getSave();
    save.gold = 20000;
    const mgr = new CampaignManager(save);
    for (const packId of ['prime_stone_booster', 'expansion1_steel_booster', 'mythic_gold_booster']) {
      const res = mgr.buyBoosterPack(packId);
      expect(res.ok).toBe(true);
      const totalQty = (res.items ?? []).reduce((acc, it) => acc + it.qty, 0);
      expect(totalQty).toBe(15);
    }

    const battleSave = mgr.getSave();
    battleSave.armies = undefined;
    battleSave.units = [
      {
        id: 'p_bomb',
        name: 'Magma Vanguard',
        loadout: {
          creatureId: 'crt_vermin',
          weaponId: null,
          shieldId: null,
          armorId: 'arm_magmabreastplate',
          specialId: null,
        },
        quantity: 1,
        squadIndex: 0,
        rowPreference: 0,
        colPreference: 2,
      },
      {
        id: 'p_oryth',
        name: 'Oryth Cultist',
        loadout: {
          creatureId: 'crt_human_wizard',
          weaponId: 'wpn_orythstaff',
          shieldId: null,
          armorId: 'arm_umentharmor',
          specialId: 'spc_luminaryring',
        },
        quantity: 1,
        squadIndex: 4,
        rowPreference: 0,
        colPreference: 0,
      },
    ];
    battleSave.squadSpeeds = ['FAST', 'HOLD', 'HOLD', 'HOLD', 'HOLD'];

    const sim = new RoundSimulation(battleSave, {
      ...ACT1_STAGES[0],
      enemyArmy: undefined,
      enemies: [
        {
          name: 'Orc Striker',
          squadIndex: 0,
          speed: 'FAST',
          quantity: 1,
          loadout: { creatureId: 'crt_orc', weaponId: 'wpn_warhammer', shieldId: null, armorId: null, specialId: null },
        },
        {
          name: 'Rear Guard',
          squadIndex: 4,
          speed: 'HOLD',
          quantity: 3,
          loadout: { creatureId: 'crt_orc', weaponId: null, shieldId: 'shd_tower', armorId: null, specialId: null },
        },
      ],
    });
    sim.startBattle();
    // Octopod (-5s) + Umenth's Plate (-10s) + Luminary Ring (-10s) reduces Splinter of Oryth (35s) -> 10s!
    for (let i = 0; i < 115; i += 1) sim.step(0.1);
    const snap = sim.getSnapshot();
    // Orc Striker had 4 DEF and killed Magma Vanguard -> Magma Plate dealt 10 Fire DMG, killing Orc Striker!
    expect(snap.actors.find((a) => a.unitEntryId === 'enemy_0')?.alive).toBe(false);
    // Oryth Cultist morphed into Demon Warrior!
    const morphed = snap.actors.find((a) => a.unitEntryId === 'p_oryth');
    expect(morphed?.loadout).toEqual(DEMON_WARRIOR_LOADOUT);
  });
});
