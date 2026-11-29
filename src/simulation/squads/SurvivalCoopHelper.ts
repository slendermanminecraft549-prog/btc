import type {
  CampaignSaveV2,
  CoopRowPosition,
  OpponentArmySpec,
  SquadSpeed,
  SquadUnitEntry,
} from '../../shared/types';
import type { DeployEntry } from './ArmyDeployer';
import { ARMY_PRESET_COUNT, SQUAD_COUNT } from '../economy/SquadGridPlacer';

// Exact SWF LoadGameSurvivalInfosScreen::onFight (army5 has active squads index 2 & 3).
// Merged co-op layout:
// - merged squad[0] is empty ('HOLD')
// - front team takes squads[1..2], back team takes squads[3..4]
function extractTwoActiveSquads(
  presetSquads: Array<Array<{ unitId: string; col: 0 | 1 | 2; row: number }>>,
  speeds: SquadSpeed[],
): [
  { placements: Array<{ unitId: string; col: 0 | 1 | 2; row: number }>; speed: SquadSpeed },
  { placements: Array<{ unitId: string; col: 0 | 1 | 2; row: number }>; speed: SquadSpeed },
] {
  const s2 = presetSquads[2] ?? [];
  const s3 = presetSquads[3] ?? [];
  if (s2.length > 0 || s3.length > 0) {
    return [
      { placements: s2, speed: speeds[2] ?? 'HOLD' },
      { placements: s3, speed: speeds[3] ?? 'HOLD' },
    ];
  }
  const nonEmpty = presetSquads
    .map((placements, idx) => ({ placements, speed: speeds[idx] ?? ('HOLD' as SquadSpeed) }))
    .filter((s) => s.placements.length > 0);
  return [
    nonEmpty[0] ?? { placements: [], speed: 'HOLD' },
    nonEmpty[1] ?? { placements: [], speed: 'HOLD' },
  ];
}

export function buildSurvivalCoopDeployPlan(
  save: CampaignSaveV2,
  partner: OpponentArmySpec,
  coopRow: CoopRowPosition,
): { entries: DeployEntry[]; speeds: SquadSpeed[] } {
  const playerArmy5 = save.armies?.[ARMY_PRESET_COUNT - 1];
  const playerUnits = playerArmy5?.units ?? save.units;
  const playerUnitsById = new Map<string, SquadUnitEntry>(playerUnits.map((u) => [u.id, u]));
  const partnerUnitsById = new Map<string, SquadUnitEntry>(partner.units.map((u) => [u.id, u]));

  const [pFront, pBack] = playerArmy5
    ? extractTwoActiveSquads(playerArmy5.squads, playerArmy5.squadSpeeds)
    : [{ placements: [], speed: 'HOLD' as SquadSpeed }, { placements: [], speed: 'HOLD' as SquadSpeed }];
  const [fFront, fBack] = extractTwoActiveSquads(partner.preset.squads, partner.preset.squadSpeeds);

  const slots: Array<{
    targetSq: number;
    placements: Array<{ unitId: string; col: 0 | 1 | 2; row: number }>;
    speed: SquadSpeed;
    unitsById: Map<string, SquadUnitEntry>;
    prefix: string;
  }> = coopRow === 'front'
    ? [
        { targetSq: 1, ...pFront, unitsById: playerUnitsById, prefix: 'coop_p' },
        { targetSq: 2, ...pBack, unitsById: playerUnitsById, prefix: 'coop_p' },
        { targetSq: 3, ...fFront, unitsById: partnerUnitsById, prefix: 'coop_f' },
        { targetSq: 4, ...fBack, unitsById: partnerUnitsById, prefix: 'coop_f' },
      ]
    : [
        { targetSq: 1, ...fFront, unitsById: partnerUnitsById, prefix: 'coop_f' },
        { targetSq: 2, ...fBack, unitsById: partnerUnitsById, prefix: 'coop_f' },
        { targetSq: 3, ...pFront, unitsById: playerUnitsById, prefix: 'coop_p' },
        { targetSq: 4, ...pBack, unitsById: playerUnitsById, prefix: 'coop_p' },
      ];

  const speeds: SquadSpeed[] = Array.from({ length: SQUAD_COUNT }, () => 'HOLD');
  const entries: DeployEntry[] = [];

  for (const slot of slots) {
    speeds[slot.targetSq] = slot.speed;
    slot.placements.forEach((p, idx) => {
      const unit = slot.unitsById.get(p.unitId);
      if (!unit) return;
      entries.push({
        entryId: `${slot.prefix}_sq${slot.targetSq}_${idx}_${unit.id}`,
        loadout: unit.loadout,
        quantity: 1,
        squadIndex: slot.targetSq,
        speed: slot.speed,
        exactCol: p.col,
        exactRow: p.row,
      });
    });
  }

  return { entries, speeds };
}
