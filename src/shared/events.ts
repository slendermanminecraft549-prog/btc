import type { ArtilleryVisual, DamageType, ProjectileVisual, Team, UnitLoadout, WeaponKind } from './types';

export type BattleEvent =
  | {
      type: 'def_damage';
      actorId: string;
      x: number;
      y: number;
      amount: number;
      damageType: DamageType;
      isSpecial?: boolean;
      hasShield?: boolean;
      unarmed?: boolean;
    }
  | {
      type: 'def_recover';
      actorId: string;
      x: number;
      y: number;
      amount: number;
    }
  | {
      type: 'actor_die';
      actorId: string;
      team: Team;
      x: number;
      y: number;
      loadout?: UnitLoadout;
      caseWidth?: number;
      caseHeight?: number;
    }
  | {
      type: 'spell_cast';
      casterId: string;
      team: Team;
      label: string;
      damageType?: DamageType;
      weaponId?: string | null;
      x: number;
      y: number;
      vfxId?: string;
      targetX?: number;
      targetY?: number;
    }
  | {
      type: 'ranged_fire';
      actorId: string;
      weaponKind?: WeaponKind | null;
      artilleryVisual?: ArtilleryVisual | null;
      projectileVisual?: ProjectileVisual;
    }
  | {
      type: 'splash_impact';
      x: number;
      y: number;
      color: number;
      radius: number;
      vfxId?: string;
      team?: Team;
    }
  | {
      type: 'vfx_play';
      vfxId: string;
      x: number;
      y: number;
      team?: Team;
      scale?: number;
    }
  | {
      type: 'unit_raise';
      actorId: string;
      team: Team;
      kind: 'undead' | 'demon_warrior' | 'immortal_warrior';
      x: number;
      y: number;
    }
  | {
      type: 'wave_start';
      wave: number;
    }
  | {
      type: 'battle_end';
      outcome: 'victory' | 'defeat' | 'draw';
    };

export class BattleEventBus {
  private queue: BattleEvent[] = [];

  public emit(event: BattleEvent): void {
    this.queue.push(event);
  }

  public drain(): BattleEvent[] {
    if (this.queue.length === 0) return [];
    const copy = this.queue;
    this.queue = [];
    return copy;
  }

  public clear(): void {
    this.queue = [];
  }
}
