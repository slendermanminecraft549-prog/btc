import type { BattleEventBus } from '../../shared/events';
import { ALL_DAMAGE_TYPES, type DamageMap, type DamageType } from '../../shared/types';
import type { GridActor } from '../units/GridActor';
import { isSpecialElementDamage } from './VfxEventMapper';

export interface MultiTypeHitResult {
  totalDamage: number;
  primaryType: DamageType;
  killed: boolean;
}

// Authentic port of SWF BC_Actor.Hit & BC_Actor.specialHit (battle_disasm.txt lines 505..843 & 2760..3228)
export function resolveMultiTypeDamage(params: {
  attacks: DamageMap;
  target: GridActor;
  bonusAttacks?: DamageMap;
  bonusResists?: DamageMap;
  unarmed?: boolean;
  events: BattleEventBus;
}): MultiTypeHitResult {
  let total = 0;
  let maxSingle = 0;
  let primaryType: DamageType = 'blunt';

  for (const dt of ALL_DAMAGE_TYPES) {
    const atk = (params.attacks[dt] ?? 0) + (params.bonusAttacks?.[dt] ?? 0);
    if (atk <= 0) continue;
    const resist = (params.target.stats.resists[dt] ?? 0) + (params.bonusResists?.[dt] ?? 0);
    // In SWF: if resist >= atk -> 0; else atk - resist (so negative resist amplifies damage when atk > 0!)
    const net = resist >= atk ? 0 : atk - resist;
    total += net;
    if (net >= maxSingle) {
      maxSingle = net;
      primaryType = dt;
    } else if (maxSingle === 0) {
      primaryType = dt;
    }
  }

  // Exact SWF fallback when all damage is absorbed or unarmed: pushdouble 0.5
  if (total <= 0) total = 0.5;
  const killed = params.target.applyDamage(total);

  params.events.emit({
    type: 'def_damage',
    actorId: params.target.id,
    x: params.target.x,
    y: params.target.y,
    amount: total,
    damageType: primaryType,
    isSpecial: isSpecialElementDamage(primaryType),
    hasShield: Boolean(params.target.loadout.shieldId),
    unarmed: params.unarmed,
  });

  if (killed) {
    params.events.emit({
      type: 'actor_die',
      actorId: params.target.id,
      team: params.target.team,
      x: params.target.x,
      y: params.target.y,
      loadout: params.target.loadout,
      caseWidth: params.target.stats.caseWidth,
      caseHeight: params.target.stats.caseHeight,
    });
  }

  return { totalDamage: total, primaryType, killed };
}
