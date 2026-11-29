import type { CreatureRace, ItemRarity, SquadSpeed, WeaponKind } from '../../shared/types';

export type ArchetypeId =
  | 'phalanx'
  | 'cavalry_charge'
  | 'arcane_coven'
  | 'gunline_artillery'
  | 'undead_horde'
  | 'orc_brutes'
  | 'mythic_elite'
  | 'balanced_legion';

export type UnitRole = 'front' | 'ranged' | 'caster' | 'artillery';

export interface ArchetypeDef {
  id: ArchetypeId;
  names: readonly string[];
  races: readonly CreatureRace[];
  frontWeapons: readonly WeaponKind[];
  backWeapons: readonly WeaponKind[];
  useShield: boolean;
  preferMount: boolean;
  allowArtillery: boolean;
  speeds: readonly SquadSpeed[];
}

export const RARITY_RANK: Record<ItemRarity, number> = {
  common: 0,
  uncommon: 1,
  rare: 2,
  epic: 3,
  legendary: 4,
};

export const ARCHETYPES: readonly ArchetypeDef[] = [
  {
    id: 'phalanx',
    names: ['Shieldwall Phalanx', 'Aegis Bastion', 'Ironclad Line', 'Bronze Spearhead'],
    races: ['human', 'immortal', 'construct'],
    frontWeapons: ['spear', 'one_hand'],
    backWeapons: ['bow', 'flag'],
    useShield: true,
    preferMount: false,
    allowArtillery: false,
    speeds: ['SLOW', 'SLOW', 'HOLD', 'HOLD', 'HOLD'],
  },
  {
    id: 'cavalry_charge',
    names: ['Thunder Hooves', 'Lancer Vanguard', 'Boar Stampede', 'Outrider Host'],
    races: ['human', 'orc', 'lycanthrope'],
    frontWeapons: ['spear', 'one_hand', 'two_hand'],
    backWeapons: ['bow', 'pistol'],
    useShield: true,
    preferMount: true,
    allowArtillery: false,
    speeds: ['FAST', 'FAST', 'FAST', 'SLOW', 'HOLD'],
  },
  {
    id: 'arcane_coven',
    names: ['Astral Conclave', 'Runebound Circle', 'Void Weavers', 'Sunfire Order'],
    races: ['human', 'angel', 'demon', 'elemental'],
    frontWeapons: ['one_hand', 'spear'],
    backWeapons: ['staff', 'flag'],
    useShield: true,
    preferMount: false,
    allowArtillery: false,
    speeds: ['SLOW', 'HOLD', 'HOLD', 'HOLD', 'HOLD'],
  },
  {
    id: 'gunline_artillery',
    names: ['Blackpowder Corps', 'Siege Battery', 'Iron Fusiliers', 'Cannonade Guard'],
    races: ['human', 'construct', 'orc'],
    frontWeapons: ['one_hand', 'spear'],
    backWeapons: ['musket', 'pistol', 'artillery'],
    useShield: false,
    preferMount: false,
    allowArtillery: true,
    speeds: ['SLOW', 'HOLD', 'HOLD', 'HOLD', 'HOLD'],
  },
  {
    id: 'undead_horde',
    names: ['Gravebound Legion', 'Blighted Swarm', 'Crypt Risen', 'Dread Necropolis'],
    races: ['undead', 'demon', 'vermin'],
    frontWeapons: ['one_hand', 'two_hand', 'spear'],
    backWeapons: ['staff', 'bow', 'artillery'],
    useShield: true,
    preferMount: false,
    allowArtillery: true,
    speeds: ['SLOW', 'FAST', 'SLOW', 'HOLD', 'HOLD'],
  },
  {
    id: 'orc_brutes',
    names: ['Bloodtusk Warband', 'Skullcrusher Horde', 'Fury Pack', 'Savage Cleavers'],
    races: ['orc', 'reptilian', 'lycanthrope'],
    frontWeapons: ['two_hand', 'one_hand'],
    backWeapons: ['bow', 'pistol'],
    useShield: false,
    preferMount: true,
    allowArtillery: false,
    speeds: ['FAST', 'FAST', 'SLOW', 'SLOW', 'HOLD'],
  },
  {
    id: 'mythic_elite',
    names: ['Celestial Chosen', 'Abyssal Harbingers', 'Titan Warhost', 'Mythic Pantheon'],
    races: ['angel', 'demon', 'immortal', 'elemental', 'horsemen'],
    frontWeapons: ['two_hand', 'spear', 'one_hand'],
    backWeapons: ['staff', 'bow', 'flag'],
    useShield: true,
    preferMount: false,
    allowArtillery: false,
    speeds: ['FAST', 'SLOW', 'SLOW', 'HOLD', 'HOLD'],
  },
  {
    id: 'balanced_legion',
    names: ['Vanguard Company', 'Borderland Host', 'Mercenary Guild', 'Crown Garrison'],
    races: ['human', 'orc', 'reptilian', 'insectoid', 'construct'],
    frontWeapons: ['one_hand', 'spear', 'two_hand'],
    backWeapons: ['bow', 'musket', 'staff'],
    useShield: true,
    preferMount: false,
    allowArtillery: true,
    speeds: ['SLOW', 'SLOW', 'HOLD', 'HOLD', 'HOLD'],
  },
];

export const PROCEDURAL_COMMANDERS = [
  'Alden', 'Brakkar', 'Cedric', 'Darian', 'Elowen', 'Fenris', 'Garrick', 'Helena',
  'Ivor', 'Jora', 'Kael', 'Lyra', 'Mordecai', 'Nyx', 'Orin', 'Pyra', 'Ronan', 'Soren',
] as const;
