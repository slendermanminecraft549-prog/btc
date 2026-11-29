import type { PlayerFlagConfig } from '../shared/flagTypes';
import type { ArmyPreset, SquadSpeed, SquadUnitEntry, UnitLoadout } from '../shared/types';

// Exact SWF sample army strings preserved from MiscConstants (ARMY3 / ARMY4)
export const SWF_ANGELIC_SQUAD_STRING =
  'Angelic Squad[A]1[A]9[A]2[A]37[U]0[GP]0[U]1[U]0[U]Unit37[U]0[U]6[U]1[M]23[PE]0[M]92[PE]0[M]131[PE]0[M]207[PE]0[M]263[A]38[U]0[GP]0[U]18[U]0[U]Unit38[U]0[U]1[U]0[M]23[PE]0[M]62[PE]-1[M]-1[PE]-1[M]-1[PE]-1[M]-1[A]1[S]12[S]0[S]-1[S]-1[S]38[S]-1[S]-1[S]-1[S]-2[S]-2[S]-2[S]-2[S]-2[S]-2[S]37[S]37[S]37[S]37[S]37[S]37[S][A]2[S]9[S]0[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S][A]3[S]6[S]0[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S][A]4[S]3[S]0[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S][A]5[S]0[S]0[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S][A]';

export const SWF_DEATH_KNIGHTS_STRING =
  'Death Knights[A]1[A]24[A]2[A]9[U]0[GP]0[U]9[U]0[U]Unit9[U]6[U]6[U]110[M]0[PE]8[M]44[PE]-1[M]-1[PE]-1[M]-1[PE]-1[M]-1[A]10[U]0[GP]0[U]19[U]0[U]Unit10[U]1[U]5[U]0[M]25[PE]3[M]90[PE]-1[M]-1[PE]1[M]205[PE]1[M]228[A]1[S]12[S]2[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-2[S]-2[S]-2[S]-2[S]-1[S]-1[S]10[S]10[S]10[S]10[S]-1[S][A]2[S]9[S]0[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S][A]3[S]6[S]0[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S][A]4[S]3[S]0[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S][A]5[S]0[S]0[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S]-1[S][A]';

export interface CuratedArmyTemplate {
  id: string;
  name: string;
  ownerName: string;
  minRank: number;
  maxRank: number;
  pointCap: 500 | 1000;
  flag: PlayerFlagConfig;
  commanderRankId: number;
  squadSpeeds: [SquadSpeed, SquadSpeed, SquadSpeed, SquadSpeed, SquadSpeed];
  units: Array<{
    name: string;
    loadout: UnitLoadout;
    placements: Array<{ squadIndex: number; col: 0 | 1 | 2; row: number }>;
  }>;
}

const mkUnit = (
  name: string,
  creatureId: string,
  weaponId: string | null,
  shieldId: string | null,
  armorId: string | null,
  specialId: string | null,
  placements: Array<{ squadIndex: number; col: 0 | 1 | 2; row: number }>,
) => ({ name, loadout: { creatureId, weaponId, shieldId, armorId, specialId }, placements });

export const CURATED_ARMY_TEMPLATES: readonly CuratedArmyTemplate[] = [
  {
    id: 'ai_iron_militia_500',
    name: 'Iron Vanguard',
    ownerName: 'SirAldric',
    minRank: 1, maxRank: 5, pointCap: 500, commanderRankId: 4,
    flag: { fondId: 2, symbole2Id: 44, symbole1Id: 22, fondTint: '#26466d', symbole2Tint: '#b8963e', symbole1Tint: '#f0e2c0' },
    squadSpeeds: ['HOLD', 'HOLD', 'FAST', 'SLOW', 'HOLD'],
    units: [
      mkUnit('Shieldsman', 'crt_human', 'wpn_broadsword', 'shd_wooden', 'arm_leather', null, [
        { squadIndex: 2, col: 2, row: 1 }, { squadIndex: 2, col: 2, row: 3 }, { squadIndex: 2, col: 2, row: 4 },
      ]),
      mkUnit('Crossbowman', 'crt_human', 'wpn_shortbow', null, 'arm_gambeson', null, [
        { squadIndex: 3, col: 0, row: 1 }, { squadIndex: 3, col: 0, row: 4 },
      ]),
    ],
  },
  {
    id: 'ai_vermin_pack_500',
    name: 'Plague Skirmishers',
    ownerName: 'Grix',
    minRank: 3, maxRank: 9, pointCap: 500, commanderRankId: 7,
    flag: { fondId: 6, symbole2Id: 46, symbole1Id: 26, fondTint: '#2b4728', symbole2Tint: '#8da138', symbole1Tint: '#e8d774' },
    squadSpeeds: ['HOLD', 'HOLD', 'FAST', 'SLOW', 'HOLD'],
    units: [
      mkUnit('Vermin Raider', 'crt_vermin', 'wpn_pike', 'shd_buckler', 'arm_furarmor', null, [
        { squadIndex: 2, col: 2, row: 0 }, { squadIndex: 2, col: 2, row: 2 }, { squadIndex: 2, col: 2, row: 4 },
      ]),
      mkUnit('Spore Caster', 'crt_imp', 'wpn_poisonstaff', null, 'arm_wizard_robe', null, [
        { squadIndex: 3, col: 0, row: 2 },
      ]),
    ],
  },
  {
    id: 'ai_orc_bruisers_1000',
    name: 'Redfang Horde',
    ownerName: 'Kragash',
    minRank: 1, maxRank: 6, pointCap: 1000, commanderRankId: 6,
    flag: { fondId: 4, symbole2Id: 45, symbole1Id: 28, fondTint: '#6a1b19', symbole2Tint: '#261f1e', symbole1Tint: '#f28b30' },
    squadSpeeds: ['FAST', 'SLOW', 'SLOW', 'HOLD', 'HOLD'],
    units: [
      mkUnit('Orc Smasher', 'crt_orc', 'wpn_mace', 'shd_wooden', 'arm_spikedleather', null, [
        { squadIndex: 0, col: 2, row: 1 }, { squadIndex: 0, col: 2, row: 2 }, { squadIndex: 0, col: 2, row: 4 },
      ]),
      mkUnit('Vermin Archer', 'crt_vermin', 'wpn_shortbow', null, 'arm_rag', null, [
        { squadIndex: 1, col: 0, row: 1 }, { squadIndex: 1, col: 0, row: 3 }, { squadIndex: 1, col: 0, row: 5 },
      ]),
    ],
  },
  {
    id: 'ai_frost_bastion_1000',
    name: 'Northern Watch',
    ownerName: 'Freyja',
    minRank: 6, maxRank: 12, pointCap: 1000, commanderRankId: 11,
    flag: { fondId: 8, symbole2Id: 49, symbole1Id: 33, fondTint: '#1f4e6e', symbole2Tint: '#8dc6e8', symbole1Tint: '#ffffff' },
    squadSpeeds: ['SLOW', 'SLOW', 'HOLD', 'HOLD', 'HOLD'],
    units: [
      mkUnit('Royal Knight', 'crt_human', 'wpn_broadsword', 'shd_tower', 'arm_platearmor', null, [
        { squadIndex: 0, col: 2, row: 0 }, { squadIndex: 0, col: 2, row: 2 }, { squadIndex: 0, col: 2, row: 4 },
      ]),
      mkUnit('Frost Mage', 'crt_human_wizard', 'wpn_icestaff', null, 'arm_wizard_robe', null, [
        { squadIndex: 1, col: 0, row: 1 }, { squadIndex: 1, col: 0, row: 4 },
      ]),
    ],
  },
  {
    id: 'ai_undead_legion_1000',
    name: 'Obsidian Crypt',
    ownerName: 'Malakor',
    minRank: 9, maxRank: 16, pointCap: 1000, commanderRankId: 15,
    flag: { fondId: 11, symbole2Id: 50, symbole1Id: 31, fondTint: '#251a33', symbole2Tint: '#6c3896', symbole1Tint: '#e3e8ee' },
    squadSpeeds: ['SLOW', 'SLOW', 'HOLD', 'HOLD', 'HOLD'],
    units: [
      mkUnit('Crypt Guard', 'crt_undead', 'wpn_blacksword', 'shd_tower', 'arm_blackarmor', null, [
        { squadIndex: 0, col: 2, row: 0 }, { squadIndex: 0, col: 2, row: 2 }, { squadIndex: 0, col: 2, row: 4 },
      ]),
      mkUnit('Plague Arcanist', 'crt_undead', 'wpn_dark_staff', null, 'arm_apprenticerobe', null, [
        { squadIndex: 2, col: 0, row: 1 }, { squadIndex: 2, col: 0, row: 3 },
      ]),
    ],
  },
  {
    id: 'ai_celestial_choir_1000',
    name: 'Celestial Choir',
    ownerName: 'Seraphiel',
    minRank: 14, maxRank: 20, pointCap: 1000, commanderRankId: 21,
    flag: { fondId: 16, symbole2Id: 58, symbole1Id: 39, fondTint: '#6b4f15', symbole2Tint: '#f5d27a', symbole1Tint: '#ffffff' },
    squadSpeeds: ['FAST', 'SLOW', 'HOLD', 'HOLD', 'HOLD'],
    units: [
      mkUnit('Seraph Cavalier', 'crt_celestial', 'wpn_soul_blade', 'shd_inquisitorshield', 'arm_angelplate', 'spc_unicorn', [
        { squadIndex: 0, col: 1, row: 1 }, { squadIndex: 0, col: 1, row: 4 },
      ]),
      mkUnit('Sun Priest', 'crt_human_wizard', 'wpn_solarstaff', null, 'arm_luminarymail', null, [
        { squadIndex: 1, col: 0, row: 2 }, { squadIndex: 1, col: 0, row: 4 },
      ]),
    ],
  },
  {
    id: 'ai_golden_shield_500',
    name: 'Dawn Phalanx',
    ownerName: 'Valerius',
    minRank: 10, maxRank: 20, pointCap: 500, commanderRankId: 18,
    flag: { fondId: 14, symbole2Id: 52, symbole1Id: 40, fondTint: '#593310', symbole2Tint: '#e8b93c', symbole1Tint: '#fff2cc' },
    squadSpeeds: ['HOLD', 'HOLD', 'SLOW', 'HOLD', 'HOLD'],
    units: [
      mkUnit('Paladin Sentinel', 'crt_human', 'wpn_broadsword', 'shd_tower', 'arm_platearmor', null, [
        { squadIndex: 2, col: 2, row: 1 }, { squadIndex: 2, col: 2, row: 3 },
      ]),
      mkUnit('Thunder Weaver', 'crt_human_wizard', 'wpn_lightningstaff', null, 'arm_wizard_robe', null, [
        { squadIndex: 3, col: 0, row: 2 },
      ]),
    ],
  },
];

export function instantiateCuratedTemplate(tmpl: CuratedArmyTemplate): {
  preset: ArmyPreset;
  units: SquadUnitEntry[];
} {
  const squads: ArmyPreset['squads'] = [[], [], [], [], []];
  const units: SquadUnitEntry[] = tmpl.units.map((u, idx) => {
    const unitId = `${tmpl.id}_u${idx}`;
    for (const p of u.placements) {
      squads[p.squadIndex].push({ unitId, col: p.col, row: p.row });
    }
    return {
      id: unitId,
      name: u.name,
      loadout: { ...u.loadout },
      quantity: Math.max(1, u.placements.length),
      squadIndex: u.placements[0]?.squadIndex ?? null,
      colPreference: u.placements[0]?.col ?? 0,
      rowPreference: u.placements[0]?.row ?? 0,
    };
  });
  return {
    preset: { name: tmpl.name, squadSpeeds: [...tmpl.squadSpeeds], squads },
    units,
  };
}
