import type { FlagLayer, FlagPartDef, FlagUnlockKind } from '../shared/flagTypes';

export const FLAG_COLOR_PALETTE: ReadonlyArray<{ id: string; hex: string | null }> = [
  { id: 'default', hex: null },
  { id: 'crimson', hex: '#b83232' },
  { id: 'royal', hex: '#2c5ea8' },
  { id: 'emerald', hex: '#2d7a46' },
  { id: 'gold', hex: '#d9a738' },
  { id: 'purple', hex: '#6d3a99' },
  { id: 'obsidian', hex: '#23292e' },
  { id: 'ivory', hex: '#f5f2dc' },
  { id: 'copper', hex: '#b8642c' },
  { id: 'teal', hex: '#267d7d' },
  { id: 'rose', hex: '#ad3b6b' },
  { id: 'silver', hex: '#9aa8b8' },
];

function part(
  id: number,
  key: string,
  layer: FlagLayer,
  visualFrame: number,
  unlockKind: FlagUnlockKind = 'starter',
  unlockReq = 0,
): FlagPartDef {
  return { id, key, layer, visualFrame, unlockKind, unlockReq };
}

const FOND_LIST: FlagPartDef[] = Array.from({ length: 22 }, (_, i) =>
  part(i, `FOND_${i + 1}`, 'fond', i + 3, 'starter', 0),
);

const SYM1_STARTER: FlagPartDef[] = [
  part(22, 'SYMBOLE1_SWORD', 'symbole1', 3),
  part(23, 'SYMBOLE1_AXE', 'symbole1', 4),
  part(24, 'SYMBOLE1_CROSS', 'symbole1', 5),
];

const SYM1_CAMPAIGN_KEYS = [
  'BAT', 'VERMIN', 'HELM', 'ORC', 'STAR', 'EAGLE', 'SKULL', 'EYE', 'BULL_SKULL', 'DRAGON',
  'FAUX', 'OCTOPOD', 'SKULL_2', 'EAGLE_2', 'BULL', 'SKULL_3', 'EAGLE_3', 'DEMON', 'UNICORN',
] as const;

const SYM1_CAMPAIGN: FlagPartDef[] = SYM1_CAMPAIGN_KEYS.map((k, idx) =>
  part(25 + idx, `SYMBOLE1_${k}`, 'symbole1', 6 + idx, 'campaign', 2 + idx),
);

const SYM1_EXTRA: FlagPartDef[] = [
  part(66, 'SYMBOLE1_SPIDER', 'symbole1', 25, 'collection', 40),
  part(67, 'SYMBOLE1_SWORD_SNAKE', 'symbole1', 26, 'collection', 80),
  part(68, 'SYMBOLE1_BOAR', 'symbole1', 27, 'collection', 120),
  part(69, 'SYMBOLE1_ROMAN', 'symbole1', 28, 'collection', 180),
  part(70, 'SYMBOLE1_OLYMPIC', 'symbole1', 29, 'collection', 240),
  part(71, 'SYMBOLE1_MOUNTAIN', 'symbole1', 30, 'survival', 4),
  part(72, 'SYMBOLE1_TOWER', 'symbole1', 31, 'survival', 8),
  part(73, 'SYMBOLE1_THORN', 'symbole1', 32, 'survival', 12),
  part(74, 'SYMBOLE1_MOON_SUN', 'symbole1', 33, 'survival', 16),
  part(75, 'SYMBOLE1_TRI_ARROW', 'symbole1', 34, 'survival', 20),
  part(76, 'SYMBOLE1_SEA_MONSTER', 'symbole1', 35, 'campaign', 24),
  part(77, 'SYMBOLE1_SPEAR_SKULL', 'symbole1', 36, 'campaign', 28),
  part(78, 'SYMBOLE1_SATAN_STAR', 'symbole1', 37, 'campaign', 34),
  part(79, 'SYMBOLE1_MOOSE', 'symbole1', 38, 'campaign', 40),
  part(80, 'SYMBOLE1_COQ', 'symbole1', 39, 'campaign', 46),
];

const SYM2_STARTER: FlagPartDef[] = [
  part(44, 'SYMBOLE2_OCTOGON', 'symbole2', 3),
  part(45, 'SYMBOLE2_HEXAGON', 'symbole2', 4),
  part(46, 'SYMBOLE2_PENTAGON', 'symbole2', 5),
];

const SYM2_CAMPAIGN_KEYS = [
  'LOSANGE', 'SUN', 'X', 'STAR', 'BANNER', 'LYS', 'SHIELD', 'CIRCLE', 'SQUARE_EXP', 'SUN_2',
  'SHIELD_2', 'PLUS', 'BANNER_2', 'GEAR', 'CROSS', 'TRIANGLE', '2SWORD', 'BADGE', 'CREST',
] as const;

const SYM2_CAMPAIGN: FlagPartDef[] = SYM2_CAMPAIGN_KEYS.map((k, idx) =>
  part(47 + idx, `SYMBOLE2_${k}`, 'symbole2', 6 + idx, 'campaign', 2 + idx),
);

export const FLAG_PARTS: readonly FlagPartDef[] = [
  ...FOND_LIST,
  ...SYM1_STARTER,
  ...SYM1_CAMPAIGN,
  ...SYM2_STARTER,
  ...SYM2_CAMPAIGN,
  ...SYM1_EXTRA,
];

export const DEFAULT_STARTER_FLAG_IDS: readonly number[] = FLAG_PARTS
  .filter((p) => p.unlockKind === 'starter')
  .map((p) => p.id);

const PART_BY_ID = new Map<number, FlagPartDef>(FLAG_PARTS.map((p) => [p.id, p]));

export function getFlagPartById(id: number | null | undefined): FlagPartDef | undefined {
  if (id === null || id === undefined) return undefined;
  return PART_BY_ID.get(id);
}

export function getFlagPartsByLayer(layer: FlagLayer): FlagPartDef[] {
  return FLAG_PARTS.filter((p) => p.layer === layer);
}

export function flagPartSvgUrl(p: FlagPartDef): string {
  return `assets/flags/${p.layer}/f${p.visualFrame.toString().padStart(3, '0')}.svg`;
}

export function flagPartTextureKey(p: FlagPartDef): string {
  return `flag_part_${p.layer}_${p.visualFrame}`;
}
