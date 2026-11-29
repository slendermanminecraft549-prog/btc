import {
  CURATED_ARMY_TEMPLATES,
  instantiateCuratedTemplate,
} from '../../data/swfSampleArmies.data';
import type {
  ArmyPreset,
  CampaignSaveV2,
  FriendEntry,
  OpponentArmySpec,
  SquadUnitEntry,
} from '../../shared/types';
import {
  computePresetTotalPoints,
  decodeArmyString,
  encodeArmyString,
} from './ArmyStringCodec';
import { createCampaignEnemyFlag } from './FlagManager';
import { opponentFromDecoded } from './OpponentGenerator';
import { computeUnitPointCost, getArmyMaxPoints } from './SquadGridPlacer';

export const FRIEND_BATTLE_WIN_GOLD = 200;
export const FRIEND_BATTLE_PARTICIPATE_GOLD = 100;

function trimPresetTo500(preset: ArmyPreset, units: SquadUnitEntry[]): { preset: ArmyPreset; units: SquadUnitEntry[] } {
  const byId = new Map(units.map((u) => [u.id, u]));
  const squads: ArmyPreset['squads'] = [[], [], [], [], []];
  const counts = new Map<string, number>();
  let used = 0;

  for (let sIdx = 0; sIdx < preset.squads.length; sIdx += 1) {
    const targetSq = sIdx % 2 === 0 ? 2 : 3;
    for (const placed of preset.squads[sIdx] ?? []) {
      const unit = byId.get(placed.unitId);
      if (!unit) continue;
      const cost = computeUnitPointCost(unit.loadout);
      if (used + cost > 500) continue;
      if (squads[targetSq].some((x) => x.col === placed.col && x.row === placed.row)) continue;
      squads[targetSq].push({ unitId: placed.unitId, col: placed.col, row: placed.row });
      counts.set(placed.unitId, (counts.get(placed.unitId) ?? 0) + 1);
      used += cost;
    }
  }

  const trimmedUnits = units
    .filter((u) => (counts.get(u.id) ?? 0) > 0)
    .map((u) => ({ ...u, quantity: counts.get(u.id) ?? u.quantity }));
  return {
    preset: {
      name: `${preset.name} (500p)`,
      squadSpeeds: ['HOLD', 'HOLD', preset.squadSpeeds[0] ?? 'SLOW', preset.squadSpeeds[1] ?? 'HOLD', 'HOLD'],
      squads,
    },
    units: trimmedUnits,
  };
}

export function createDefaultFriendsRoster(): FriendEntry[] {
  const starters = ['ai_iron_militia_500', 'ai_frost_bastion_1000', 'ai_undead_legion_1000', 'ai_celestial_choir_1000'];
  const companion500 = CURATED_ARMY_TEMPLATES.find((c) => c.id === 'ai_vermin_pack_500') ?? CURATED_ARMY_TEMPLATES[0];
  const compBuilt = instantiateCuratedTemplate(companion500);
  const comp500Str = encodeArmyString(compBuilt.preset, compBuilt.units, 500, companion500.ownerName);

  return starters.map((id, idx) => {
    const tmpl = CURATED_ARMY_TEMPLATES.find((c) => c.id === id) ?? CURATED_ARMY_TEMPLATES[0];
    const { preset, units } = instantiateCuratedTemplate(tmpl);
    const fullStr = encodeArmyString(preset, units, tmpl.pointCap, tmpl.ownerName);
    const small = tmpl.pointCap === 500
      ? { preset, units }
      : trimPresetTo500(preset, units);
    const smallStr = small.units.length > 0
      ? encodeArmyString(small.preset, small.units, 500, tmpl.ownerName)
      : comp500Str;

    return {
      id: `npc_friend_${idx + 1}`,
      name: tmpl.ownerName,
      commanderRankId: tmpl.commanderRankId,
      rank500: Math.max(1, Math.min(20, tmpl.minRank + 1)),
      rank1000: Math.max(1, Math.min(20, Math.round((tmpl.minRank + tmpl.maxRank) / 2))),
      flag: { ...tmpl.flag },
      army1000String: fullStr,
      army500String: smallStr,
      isPresetNpc: true,
    };
  });
}

export function ensureFriendsState(save: CampaignSaveV2): FriendEntry[] {
  if (!Array.isArray(save.friends)) {
    save.friends = createDefaultFriendsRoster();
  }
  return save.friends;
}

export function addFriendFromString(
  save: CampaignSaveV2,
  friendName: string,
  rawArmyString: string,
): { ok: true; friend: FriendEntry } | { ok: false; errorKey: string } {
  const cleanName = friendName.trim().slice(0, 24);
  if (!cleanName) return { ok: false, errorKey: 'modes.errFriendName' };

  const decoded = decodeArmyString(rawArmyString);
  if (!decoded || decoded.units.length === 0) {
    return { ok: false, errorKey: 'modes.errInvalidArmyString' };
  }

  ensureFriendsState(save);
  const army1000String = encodeArmyString(decoded.preset, decoded.units, 1000, cleanName);
  const small = decoded.totalPoints <= getArmyMaxPoints(4)
    ? { preset: decoded.preset, units: decoded.units }
    : trimPresetTo500(decoded.preset, decoded.units);
  const army500String = small.units.length > 0
    ? encodeArmyString(small.preset, small.units, 500, cleanName)
    : army1000String;

  const seed = save.friends!.length + cleanName.length * 7;
  const entry: FriendEntry = {
    id: `fr_${Date.now()}_${seed}`,
    name: cleanName,
    commanderRankId: 4,
    rank500: 1,
    rank1000: 1,
    flag: createCampaignEnemyFlag(seed + 11),
    army1000String,
    army500String,
    isPresetNpc: false,
  };
  save.friends!.push(entry);
  return { ok: true, friend: entry };
}

export function removeFriendById(save: CampaignSaveV2, friendId: string): boolean {
  ensureFriendsState(save);
  const idx = save.friends!.findIndex((f) => f.id === friendId);
  if (idx < 0) return false;
  save.friends!.splice(idx, 1);
  return true;
}

export function getFriendDecodedArmy(
  friend: FriendEntry,
  pointCap: 500 | 1000,
): OpponentArmySpec | null {
  const raw = pointCap === 500 ? friend.army500String : friend.army1000String;
  const decoded = decodeArmyString(raw);
  if (!decoded) return null;
  const totalPts = computePresetTotalPoints(decoded.preset, decoded.units);
  const spec = opponentFromDecoded(decoded, {
    id: `${friend.id}_${pointCap}`,
    ownerName: friend.name,
    rank: pointCap === 500 ? friend.rank500 : friend.rank1000,
    flag: friend.flag,
    source: 'friend',
    forcedCap: pointCap,
  });
  spec.totalPoints = totalPts;
  return spec;
}

export function computeFriendBattleGold(outcome: 'victory' | 'defeat' | 'draw'): number {
  return outcome === 'victory' ? FRIEND_BATTLE_WIN_GOLD : FRIEND_BATTLE_PARTICIPATE_GOLD;
}
