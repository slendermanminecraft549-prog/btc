import { describe, expect, it } from 'vitest';
import { resolveActorAnimFrame, type ActorAnimTracker } from '../src/rendering/RigClipResolver';
import type { GridActorSnapshot } from '../src/shared/types';
import { BattleEventBus } from '../src/shared/events';
import { ProjectileSim } from '../src/simulation/combat/ProjectileSim';
import {
  resolveSimultaneousTurnAttacks,
  triggerTurnAttackAnimations,
} from '../src/simulation/combat/TurnCombatResolver';
import { BattleGrid } from '../src/simulation/squads/BattleGrid';
import { GridActor } from '../src/simulation/units/GridActor';

function makeSnapshot(overrides: Partial<GridActorSnapshot> = {}): GridActorSnapshot {
  return {
    id: 'a1',
    unitEntryId: 'u1',
    team: 'player',
    squadIndex: 0,
    col: 10,
    row: 0,
    caseWidth: 1,
    caseHeight: 1,
    x: 100,
    y: 100,
    def: 10,
    maxDef: 10,
    alive: true,
    loadout: { creatureId: 'crt_human', weaponId: 'wpn_dagger', shieldId: null, armorId: null, specialId: null },
    state: 'idle',
    attackFlash: 0,
    castProgress: 0,
    reloadProgress: 0,
    movedThisTurn: false,
    isFast: false,
    isReloading: false,
    isAiming: false,
    isGatheringMagic: false,
    attackVariant: 0,
    attackSeq: 0,
    ...overrides,
  };
}

describe('One-shot Attack Animation Playback', () => {
  it('does not play attack animation when attackSeq has not incremented, even if state is attack or attackFlash > 0', () => {
    const tracker: ActorAnimTracker = {
      animSeed: 0,
      lastAttackSeq: 0,
      attackAnimElapsed: -1,
      attackAnimKind: null,
    };
    const snap = makeSnapshot({ state: 'attack', attackFlash: 0.25, attackSeq: 0 });
    const res = resolveActorAnimFrame(snap, tracker, 1.5, 0.05);
    expect(res.rigAnim).toBe('idle');
  });

  it('plays attack animation frames 0..5 exactly once per attackSeq increment and returns to idle', () => {
    const tracker: ActorAnimTracker = {
      animSeed: 0,
      lastAttackSeq: 0,
      attackAnimElapsed: -1,
      attackAnimKind: null,
    };
    const snap = makeSnapshot({ state: 'attack', attackSeq: 1 });
    const frames: number[] = [];
    const anims: string[] = [];
    // 14 FPS -> 6 frames = ~0.4286s. Step at 1/14s per tick, plus extra ticks after completion.
    const dt = 1 / 14 + 0.001;
    for (let i = 0; i < 10; i += 1) {
      const res = resolveActorAnimFrame(snap, tracker, i * dt, dt);
      anims.push(res.rigAnim);
      frames.push(res.frameIdx);
    }

    expect(anims.slice(0, 6)).toEqual(['attack', 'attack', 'attack', 'attack', 'attack', 'attack']);
    expect(frames.slice(0, 6)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(anims.slice(6)).toEqual(['idle', 'idle', 'idle', 'idle']);
  });

  it('increments attackSeq only when an actor actually attacks a living target', () => {
    const grid = new BattleGrid();
    const attacker = new GridActor({
      id: 'p1',
      unitEntryId: 'u1',
      team: 'player',
      squadIndex: 0,
      speed: 'SLOW',
      loadout: { creatureId: 'crt_human', weaponId: 'wpn_dagger', shieldId: null, armorId: null, specialId: null },
      col: 10,
      row: 0,
      bonusDef: 0,
    });
    const deadTarget = new GridActor({
      id: 'e1',
      unitEntryId: 'u2',
      team: 'enemy',
      squadIndex: 0,
      speed: 'SLOW',
      loadout: { creatureId: 'crt_human', weaponId: 'wpn_dagger', shieldId: null, armorId: null, specialId: null },
      col: 11,
      row: 0,
      bonusDef: 0,
    });
    deadTarget.alive = false;
    attacker.canAttackThisTurn = true;
    attacker.focusTargetId = deadTarget.id;

    triggerTurnAttackAnimations([attacker, deadTarget]);
    resolveSimultaneousTurnAttacks({
      actors: [attacker, deadTarget],
      grid,
      projectiles: new ProjectileSim(),
      events: new BattleEventBus(),
    });
    expect(attacker.attackSeq).toBe(0);
    expect(attacker.attackFlash).toBe(0);

    deadTarget.alive = true;
    triggerTurnAttackAnimations([attacker, deadTarget]);
    resolveSimultaneousTurnAttacks({
      actors: [attacker, deadTarget],
      grid,
      projectiles: new ProjectileSim(),
      events: new BattleEventBus(),
    });
    expect(attacker.attackSeq).toBe(1);
    expect(attacker.attackFlash).toBe(0.25);
  });
});
