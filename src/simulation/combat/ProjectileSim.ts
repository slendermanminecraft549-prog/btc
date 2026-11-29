import type { BattleEventBus } from '../../shared/events';
import type { DamageMap, GridProjectileSnapshot, Team } from '../../shared/types';
import type { BattleGrid } from '../squads/BattleGrid';
import type { GridActor } from '../units/GridActor';
import { resolveMultiTypeDamage } from './DamageFormula';
import type { AuraBonusLookup } from './SpellAndAura';
import { getProjectileImpactVfx } from './VfxEventMapper';

interface ActiveProjectile {
  id: string;
  ownerId?: string;
  team: Team;
  visual: GridProjectileSnapshot['visual'];
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  targetCol: number;
  targetRow: number;
  targetActorId: string;
  elapsed: number;
  duration: number;
  attacks: DamageMap;
  splashCols: number;
  splashRows: number;
  pierceBehindCases: number;
}

export class ProjectileSim {
  private list: ActiveProjectile[] = [];
  private seq = 0;

  public clear(): void {
    this.list = [];
  }

  public spawn(params: {
    ownerId?: string;
    team: Team;
    visual: GridProjectileSnapshot['visual'];
    startX: number;
    startY: number;
    targetX: number;
    targetY: number;
    targetCol: number;
    targetRow: number;
    targetActorId: string;
    attacks: DamageMap;
    splashCols?: number;
    splashRows?: number;
    pierceBehindCases?: number;
  }): void {
    const dist = Math.hypot(params.targetX - params.startX, params.targetY - params.startY);
    const speed = params.visual === 'boulder' ? 280 : params.visual === 'arrow' ? 480 : 380;
    this.list.push({
      id: `gp_${++this.seq}`,
      ...params,
      splashCols: params.splashCols ?? 0,
      splashRows: params.splashRows ?? 0,
      pierceBehindCases: params.pierceBehindCases ?? 0,
      elapsed: 0,
      duration: Math.max(0.18, dist / speed),
    });
  }

  public update(
    dt: number,
    actors: GridActor[],
    grid: BattleGrid,
    events: BattleEventBus,
    auraLookup?: AuraBonusLookup,
    onActorKilled?: (killer: GridActor | undefined, dead: GridActor) => void,
  ): void {
    const next: ActiveProjectile[] = [];
    for (const p of this.list) {
      p.elapsed += dt;
      if (p.elapsed < p.duration) {
        next.push(p);
        continue;
      }
      this.impact(p, actors, grid, events, auraLookup, onActorKilled);
    }
    this.list = next;
  }

  private impact(
    p: ActiveProjectile,
    actors: GridActor[],
    grid: BattleGrid,
    events: BattleEventBus,
    auraLookup?: AuraBonusLookup,
    onActorKilled?: (killer: GridActor | undefined, dead: GridActor) => void,
  ): void {
    const enemies = actors.filter((a) => a.alive && a.team !== p.team);
    if (enemies.length === 0) return;
    const owner = p.ownerId ? actors.find((a) => a.id === p.ownerId) : undefined;

    if (p.splashCols > 0 && p.splashRows > 0) {
      const dir = p.team === 'player' ? 1 : -1;
      const hitSet = new Set<GridActor>();
      for (let dc = 0; dc < p.splashCols; dc += 1) {
        for (let dr = 0; dr < p.splashRows; dr += 1) {
          const occ = grid.getAt(p.targetCol + dir * dc, p.targetRow + dr);
          if (occ && occ.team !== p.team) hitSet.add(occ);
        }
      }
      if (hitSet.size === 0) {
        const fallback = enemies.find((e) => e.id === p.targetActorId);
        if (fallback) hitSet.add(fallback);
      }
      for (const t of hitSet) {
        const res = resolveMultiTypeDamage({
          attacks: p.attacks,
          bonusResists: auraLookup?.getResistBonus(t),
          target: t,
          events,
        });
        if (res.killed) {
          grid.remove(t);
          onActorKilled?.(owner, t);
        }
      }
      events.emit({
        type: 'splash_impact',
        x: p.targetX,
        y: p.targetY,
        color: p.visual === 'boulder' || p.visual === 'catapult' ? 0xd9a86c : 0xff7733,
        radius: p.splashRows > 1 ? 58 : 38,
        vfxId: getProjectileImpactVfx(p.visual, p.splashRows),
        team: p.team,
      });
      return;
    }

    const intended =
      enemies.find((e) => e.id === p.targetActorId) ??
      enemies.reduce((best, cur) =>
        Math.abs(cur.col - p.targetCol) < Math.abs(best.col - p.targetCol) ? cur : best,
      );
    const hitSet = new Set<GridActor>([intended]);
    if (p.pierceBehindCases > 0) {
      const dir = p.team === 'player' ? 1 : -1;
      for (let step = 1; step <= p.pierceBehindCases; step += 1) {
        const behind = grid.getAt(intended.col + dir * step, intended.row);
        if (behind && behind.alive && behind.team !== p.team) hitSet.add(behind);
      }
    }
    const impactVfx = getProjectileImpactVfx(p.visual, 1);
    if (impactVfx) {
      events.emit({ type: 'vfx_play', vfxId: impactVfx, x: intended.x, y: intended.y, team: p.team });
    }
    for (const hitTarget of hitSet) {
      const res = resolveMultiTypeDamage({
        attacks: p.attacks,
        bonusResists: auraLookup?.getResistBonus(hitTarget),
        target: hitTarget,
        events,
      });
      if (res.killed) {
        grid.remove(hitTarget);
        onActorKilled?.(owner, hitTarget);
      }
    }
  }

  public getSnapshots(): GridProjectileSnapshot[] {
    return this.list.map((p) => {
      const t = Math.min(1, p.elapsed / p.duration);
      const arc = p.visual === 'boulder' ? 88 : p.visual === 'arrow' ? 46 : 20;
      return {
        id: p.id,
        team: p.team,
        visual: p.visual,
        x: p.startX + (p.targetX - p.startX) * t,
        y: p.startY + (p.targetY - p.startY) * t - Math.sin(t * Math.PI) * arc,
        targetX: p.targetX,
        targetY: p.targetY,
      };
    });
  }
}
