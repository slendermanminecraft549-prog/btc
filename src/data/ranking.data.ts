import type { CommanderRankDef, PvpRankTierDef } from '../shared/modeTypes';

// Exact 20 per-army PvP ranks from SWF BC_MetaArmy.GetRankName / Sprite 2121
export const PVP_RANK_TIERS: readonly PvpRankTierDef[] = [
  { rank: 1, i18nKey: 'rank.pvp.1', enName: 'WOOD CHALLENGER', viName: 'Gỗ - Thách Đấu', tierGroup: 'wood', colorHex: '#b38357', emblemKey: 'ui_rank_1', emblemUrl: 'assets/ui_vectors/rank_1.svg' },
  { rank: 2, i18nKey: 'rank.pvp.2', enName: 'WOOD CONTENDER', viName: 'Gỗ - Tranh Tài', tierGroup: 'wood', colorHex: '#b38357', emblemKey: 'ui_rank_2', emblemUrl: 'assets/ui_vectors/rank_2.svg' },
  { rank: 3, i18nKey: 'rank.pvp.3', enName: 'WOOD VETERAN', viName: 'Gỗ - Lão Luyện', tierGroup: 'wood', colorHex: '#c99765', emblemKey: 'ui_rank_3', emblemUrl: 'assets/ui_vectors/rank_3.svg' },
  { rank: 4, i18nKey: 'rank.pvp.4', enName: 'STEEL CHALLENGER', viName: 'Thép - Thách Đấu', tierGroup: 'steel', colorHex: '#9ba8b8', emblemKey: 'ui_rank_4', emblemUrl: 'assets/ui_vectors/rank_4.svg' },
  { rank: 5, i18nKey: 'rank.pvp.5', enName: 'STEEL CONTENDER', viName: 'Thép - Tranh Tài', tierGroup: 'steel', colorHex: '#a9b8c9', emblemKey: 'ui_rank_5', emblemUrl: 'assets/ui_vectors/rank_5.svg' },
  { rank: 6, i18nKey: 'rank.pvp.6', enName: 'STEEL VETERAN', viName: 'Thép - Lão Luyện', tierGroup: 'steel', colorHex: '#c2cfde', emblemKey: 'ui_rank_6', emblemUrl: 'assets/ui_vectors/rank_6.svg' },
  { rank: 7, i18nKey: 'rank.pvp.7', enName: 'COPPER CHALLENGER', viName: 'Đồng - Thách Đấu', tierGroup: 'copper', colorHex: '#d48255', emblemKey: 'ui_rank_7', emblemUrl: 'assets/ui_vectors/rank_7.svg' },
  { rank: 8, i18nKey: 'rank.pvp.8', enName: 'COPPER CONTENDER', viName: 'Đồng - Tranh Tài', tierGroup: 'copper', colorHex: '#e08e5d', emblemKey: 'ui_rank_8', emblemUrl: 'assets/ui_vectors/rank_8.svg' },
  { rank: 9, i18nKey: 'rank.pvp.9', enName: 'COPPER VETERAN', viName: 'Đồng - Lão Luyện', tierGroup: 'copper', colorHex: '#ec9f70', emblemKey: 'ui_rank_9', emblemUrl: 'assets/ui_vectors/rank_9.svg' },
  { rank: 10, i18nKey: 'rank.pvp.10', enName: 'SILVER CHALLENGER', viName: 'Bạc - Thách Đấu', tierGroup: 'silver', colorHex: '#cfd8e3', emblemKey: 'ui_rank_10', emblemUrl: 'assets/ui_vectors/rank_10.svg' },
  { rank: 11, i18nKey: 'rank.pvp.11', enName: 'SILVER CONTENDER', viName: 'Bạc - Tranh Tài', tierGroup: 'silver', colorHex: '#dfe7f2', emblemKey: 'ui_rank_11', emblemUrl: 'assets/ui_vectors/rank_11.svg' },
  { rank: 12, i18nKey: 'rank.pvp.12', enName: 'SILVER VETERAN', viName: 'Bạc - Lão Luyện', tierGroup: 'silver', colorHex: '#eef4fc', emblemKey: 'ui_rank_12', emblemUrl: 'assets/ui_vectors/rank_12.svg' },
  { rank: 13, i18nKey: 'rank.pvp.13', enName: 'GOLD CHALLENGER', viName: 'Vàng - Thách Đấu', tierGroup: 'gold', colorHex: '#e8b93c', emblemKey: 'ui_rank_13', emblemUrl: 'assets/ui_vectors/rank_13.svg' },
  { rank: 14, i18nKey: 'rank.pvp.14', enName: 'GOLD CONTENDER', viName: 'Vàng - Tranh Tài', tierGroup: 'gold', colorHex: '#f4c74e', emblemKey: 'ui_rank_14', emblemUrl: 'assets/ui_vectors/rank_14.svg' },
  { rank: 15, i18nKey: 'rank.pvp.15', enName: 'GOLD VETERAN', viName: 'Vàng - Lão Luyện', tierGroup: 'gold', colorHex: '#ffe078', emblemKey: 'ui_rank_15', emblemUrl: 'assets/ui_vectors/rank_15.svg' },
  { rank: 16, i18nKey: 'rank.pvp.16', enName: 'PLATINUM CHALLENGER', viName: 'Bạch Kim - Thách Đấu', tierGroup: 'platinum', colorHex: '#7be0d8', emblemKey: 'ui_rank_16', emblemUrl: 'assets/ui_vectors/rank_16.svg' },
  { rank: 17, i18nKey: 'rank.pvp.17', enName: 'PLATINUM CONTENDER', viName: 'Bạch Kim - Tranh Tài', tierGroup: 'platinum', colorHex: '#8ef0e8', emblemKey: 'ui_rank_17', emblemUrl: 'assets/ui_vectors/rank_17.svg' },
  { rank: 18, i18nKey: 'rank.pvp.18', enName: 'PLATINUM VETERAN', viName: 'Bạch Kim - Lão Luyện', tierGroup: 'platinum', colorHex: '#aef9f3', emblemKey: 'ui_rank_18', emblemUrl: 'assets/ui_vectors/rank_18.svg' },
  { rank: 19, i18nKey: 'rank.pvp.19', enName: 'CHAMPION', viName: 'Quán Quân', tierGroup: 'champion', colorHex: '#ff8a4c', emblemKey: 'ui_rank_19', emblemUrl: 'assets/ui_vectors/rank_19.svg' },
  { rank: 20, i18nKey: 'rank.pvp.20', enName: 'LEGEND', viName: 'Huyền Thoại', tierGroup: 'legend', colorHex: '#ff5277', emblemKey: 'ui_rank_20', emblemUrl: 'assets/ui_vectors/rank_20.svg' },
];

// Exact 24 ranks from SWF ModelRankingEnum (Serf -> Emperor)
export const COMMANDER_RANKS_24: readonly CommanderRankDef[] = [
  { id: 1, key: 'rank.cmd.1', enName: 'Serf', viName: 'Nông Nô', minHonor: 0 },
  { id: 2, key: 'rank.cmd.2', enName: 'Peasant', viName: 'Nông Dân', minHonor: 20 },
  { id: 3, key: 'rank.cmd.3', enName: 'Conscript', viName: 'Tân Binh', minHonor: 45 },
  { id: 4, key: 'rank.cmd.4', enName: 'Squire', viName: 'Hầu Cận', minHonor: 75 },
  { id: 5, key: 'rank.cmd.5', enName: 'Men At Arms', viName: 'Bộ Binh', minHonor: 110 },
  { id: 6, key: 'rank.cmd.6', enName: 'Soldier', viName: 'Chiến Binh', minHonor: 150 },
  { id: 7, key: 'rank.cmd.7', enName: 'Mercenary', viName: 'Lính Đánh Thuê', minHonor: 200 },
  { id: 8, key: 'rank.cmd.8', enName: 'Elite Soldier', viName: 'Tinh Nhuệ', minHonor: 260 },
  { id: 9, key: 'rank.cmd.9', enName: 'Captain', viName: 'Đội Trưởng', minHonor: 330 },
  { id: 10, key: 'rank.cmd.10', enName: 'Knight', viName: 'Hiệp Sĩ', minHonor: 410 },
  { id: 11, key: 'rank.cmd.11', enName: 'Baron', viName: 'Nam Tước', minHonor: 500 },
  { id: 12, key: 'rank.cmd.12', enName: 'Duke', viName: 'Công Tước', minHonor: 610 },
  { id: 13, key: 'rank.cmd.13', enName: 'Lord', viName: 'Lãnh Chúa', minHonor: 740 },
  { id: 14, key: 'rank.cmd.14', enName: 'Champion', viName: 'Chiến Quán', minHonor: 890 },
  { id: 15, key: 'rank.cmd.15', enName: 'Commander', viName: 'Chỉ Huy', minHonor: 1060 },
  { id: 16, key: 'rank.cmd.16', enName: 'General', viName: 'Đại Tướng', minHonor: 1250 },
  { id: 17, key: 'rank.cmd.17', enName: 'Battle Master', viName: 'Chiến Sư', minHonor: 1470 },
  { id: 18, key: 'rank.cmd.18', enName: 'Hero', viName: 'Anh Hùng', minHonor: 1720 },
  { id: 19, key: 'rank.cmd.19', enName: 'Arch Duke', viName: 'Đại Công Tước', minHonor: 2000 },
  { id: 20, key: 'rank.cmd.20', enName: 'Chancellor', viName: 'Tể Tướng', minHonor: 2320 },
  { id: 21, key: 'rank.cmd.21', enName: 'Warlord', viName: 'Chiến Vương', minHonor: 2680 },
  { id: 22, key: 'rank.cmd.22', enName: 'King', viName: 'Quốc Vương', minHonor: 3100 },
  { id: 23, key: 'rank.cmd.23', enName: 'Overlord', viName: 'Bá Chủ', minHonor: 3600 },
  { id: 24, key: 'rank.cmd.24', enName: 'Emperor', viName: 'Hoàng Đế', minHonor: 4200 },
];

export const PVP_RANK_MIN = 1;
export const PVP_RANK_MAX = 20;
export const PVP_METER_MIN = -10;
export const PVP_METER_MAX = 10;

export function getPvpRankTier(rank: number): PvpRankTierDef {
  const clamped = Math.max(PVP_RANK_MIN, Math.min(PVP_RANK_MAX, Math.round(rank)));
  return PVP_RANK_TIERS[clamped - 1];
}

export function getCommanderRankById(id: number): CommanderRankDef {
  const clamped = Math.max(1, Math.min(24, Math.round(id)));
  return COMMANDER_RANKS_24[clamped - 1];
}

export function getCommanderRankForHonor(honor: number): CommanderRankDef {
  const safeHonor = Math.max(0, Math.floor(honor));
  let matched = COMMANDER_RANKS_24[0];
  for (const r of COMMANDER_RANKS_24) {
    if (safeHonor >= r.minHonor) matched = r;
  }
  return matched;
}
