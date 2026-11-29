import { BattleEventBus, type BattleEvent } from '../shared/events';
import type { ActStageDef, CampaignSaveV2, OpponentArmySpec, RoundSnapshot, Team } from '../shared/types';
import { handleActorDeath, type PendingRaiseEntry } from './combat/DeathAndSummonEffects';
import { ProjectileSim } from './combat/ProjectileSim';
import { buildAuraAttackLookup } from './combat/SpellAndAura';
import { applyBattleStartEffects, processTurnTimedEffects, syncDynamicChargeAuras } from './combat/StartAndTimedEffects';
import { applyOnKillTriggers, lockTargetsForNewTurn, resolveSimultaneousTurnAttacks, triggerTurnAttackAnimations } from './combat/TurnCombatResolver';
import { buildOpponentDeployPlan, buildPlayerDeployPlan, buildStageEnemyDeployPlan, deployTeamToGrid } from './squads/ArmyDeployer';
import { BattleGrid } from './squads/BattleGrid';
import { BattleArmySim } from './squads/BattleSquadSim';
import { GRID_COLS, GRID_ROWS, type GridActor } from './units/GridActor';

// Authentic SWF RoundManager timing: 36 frames @ 36 FPS = 1.0s per turn; HitTarget at frame 30/36
export const TURN_DURATION_SEC = 1.0;
const ATTACK_ANIM_PHASE_RATIO = 15 / 36;
const HIT_PHASE_RATIO = 30 / 36;
const MAX_ROUND_SEC = 300;

export class RoundSimulation {
  public readonly events = new BattleEventBus();
  private readonly grid = new BattleGrid();
  private readonly projectiles = new ProjectileSim();
  private readonly actors: GridActor[] = [];
  private readonly pendingRaises: PendingRaiseEntry[] = [];
  public readonly army1: BattleArmySim;
  public readonly army2: BattleArmySim;

  private phase: RoundSnapshot['phase'] = 'ready';
  private forcedLosingTeam: Team | null = null;
  private elapsedSec = 0;
  private turnElapsed = 0;
  private turnStarted = false;
  private attackAnimTriggeredThisTurn = false;
  private hitsResolvedThisTurn = false;
  private idleTurns = 0;

  constructor(
    playerSave: CampaignSaveV2,
    target: ActStageDef | { opponent: OpponentArmySpec; playerArmyIndex?: number },
  ) {
    const isPvp = 'opponent' in target;
    const playerPlan = buildPlayerDeployPlan(playerSave, isPvp ? target.playerArmyIndex : undefined);
    const playerActors = deployTeamToGrid(this.grid, 'player', playerPlan.entries);
    const enemyPlan = isPvp
      ? buildOpponentDeployPlan(target.opponent)
      : buildStageEnemyDeployPlan(target);
    const enemyActors = deployTeamToGrid(this.grid, 'enemy', enemyPlan.entries);

    this.actors.push(...playerActors, ...enemyActors);
    this.army1 = new BattleArmySim('player', playerActors, playerPlan.speeds);
    this.army2 = new BattleArmySim('enemy', enemyActors, enemyPlan.speeds);
    applyBattleStartEffects(this.actors);
  }

  public startBattle(): void {
    if (this.phase === 'ready') this.phase = 'running';
  }

  public step(dt: number): void {
    if (this.phase !== 'running' || dt <= 0) return;

    const stepDt = Math.min(dt, 0.1);
    this.elapsedSec += stepDt;

    for (const actor of this.actors) {
      if (actor.alive && actor.attackFlash > 0) {
        actor.attackFlash = Math.max(0, actor.attackFlash - stepDt);
      }
    }

    if (!this.turnStarted) {
      this.executeNewTurn();
      if (this.phase !== 'running') return;
      this.turnStarted = true;
      this.attackAnimTriggeredThisTurn = false;
      this.hitsResolvedThisTurn = false;
    }

    this.turnElapsed += stepDt;
    const perc01 = Math.min(1, this.turnElapsed / TURN_DURATION_SEC);

    for (const actor of this.actors) {
      if (actor.alive) actor.interpolateTurn(perc01);
    }

    if (!this.attackAnimTriggeredThisTurn && perc01 >= ATTACK_ANIM_PHASE_RATIO) {
      this.attackAnimTriggeredThisTurn = true;
      triggerTurnAttackAnimations(this.actors);
    }

    if (!this.hitsResolvedThisTurn && perc01 >= HIT_PHASE_RATIO) {
      this.hitsResolvedThisTurn = true;
      resolveSimultaneousTurnAttacks({
        actors: this.actors,
        grid: this.grid,
        projectiles: this.projectiles,
        events: this.events,
        army1: this.army1,
        army2: this.army2,
        pendingRaises: this.pendingRaises,
        onInstantTeamLoss: (team) => { this.forcedLosingTeam = team; },
      });
    }

    const auraLookup = buildAuraAttackLookup(this.actors);
    this.projectiles.update(stepDt, this.actors, this.grid, this.events, auraLookup, (killer, dead) => {
      if (killer) {
        applyOnKillTriggers({ killer, actors: this.actors, grid: this.grid, army1: this.army1, army2: this.army2, events: this.events });
      }
      handleActorDeath({
        dead, actors: this.actors, grid: this.grid, events: this.events,
        pendingRaises: this.pendingRaises, onInstantTeamLoss: (team) => { this.forcedLosingTeam = team; },
      });
    });

    if (this.turnElapsed >= TURN_DURATION_SEC) {
      this.turnElapsed -= TURN_DURATION_SEC;
      this.turnStarted = false;
      processTurnTimedEffects({
        actors: this.actors, grid: this.grid, army1: this.army1, army2: this.army2,
        events: this.events, pendingRaises: this.pendingRaises,
        onInstantTeamLoss: (team) => { this.forcedLosingTeam = team; },
      });
      this.checkOutcome();
    }
  }

  private executeNewTurn(): void {
    const c1 = this.army1.updateUnits();
    const c2 = this.army2.updateUnits();
    if (c1 || c2) this.stopBattleField();

    this.checkOutcome();
    if (this.phase !== 'running') return;

    for (const actor of this.actors) {
      if (actor.alive) actor.beginTurn();
    }

    if (this.idleTurns >= 4) {
      this.army1.promoteNextHoldSquad();
      this.army2.promoteNextHoldSquad();
    }
    const m1 = this.army1.executeArmyMove(false, this.grid, this.army2, false);
    this.checkBattleField();
    const m2 = this.army2.executeArmyMove(false, this.grid, this.army1, false);
    this.checkBattleField();

    const f1 = this.army1.executeArmyMove(true, this.grid, this.army2, false);
    this.checkBattleField();
    const f2 = this.army2.executeArmyMove(true, this.grid, this.army1, false);
    this.checkBattleField();

    syncDynamicChargeAuras(this.actors);
    const anyAttack = lockTargetsForNewTurn(this.actors, this.grid);
    const anyActive = m1 || m2 || f1 || f2 || anyAttack || this.projectiles.getSnapshots().length > 0;
    this.idleTurns = anyActive ? 0 : this.idleTurns + 1;
  }

  private checkBattleField(): void {
    const s1 = this.army1.squadQueue[0];
    const s2 = this.army2.squadQueue[0];
    if (s1 && s2 && s2.position - s1.position <= 3) {
      s1.inBattleField = true;
      s2.inBattleField = true;
    }
  }

  private stopBattleField(): void {
    for (const sq of this.army1.squadQueue) sq.inBattleField = false;
    for (const sq of this.army2.squadQueue) sq.inBattleField = false;
  }

  private checkOutcome(): void {
    if (this.forcedLosingTeam === 'player') {
      this.phase = 'defeat';
      this.events.emit({ type: 'battle_end', outcome: 'defeat' });
      return;
    }
    if (this.forcedLosingTeam === 'enemy') {
      this.phase = 'victory';
      this.events.emit({ type: 'battle_end', outcome: 'victory' });
      return;
    }

    // Match SWF RoundManager::CheckVictorious -> BattleArmy::CheckAllUnitsDead:
    // victory/defeat is decided solely by living actors, not pending corpse raises
    // (otherwise arm_immortalarmor would re-queue itself forever after all enemies die).
    const pAlive = this.actors.some((a) => a.team === 'player' && a.alive);
    const eAlive = this.actors.some((a) => a.team === 'enemy' && a.alive);

    if (!pAlive && !eAlive) {
      this.phase = 'draw';
      this.events.emit({ type: 'battle_end', outcome: 'draw' });
    } else if (!eAlive) {
      this.phase = 'victory';
      this.events.emit({ type: 'battle_end', outcome: 'victory' });
    } else if (!pAlive) {
      this.phase = 'defeat';
      this.events.emit({ type: 'battle_end', outcome: 'defeat' });
    } else if (this.elapsedSec >= MAX_ROUND_SEC) {
      this.phase = 'draw';
      this.events.emit({ type: 'battle_end', outcome: 'draw' });
    }
  }

  public drainEvents(): BattleEvent[] {
    return this.events.drain();
  }

  public getSnapshot(): RoundSnapshot {
    let playerAlive = 0;
    let playerTotal = 0;
    let enemyAlive = 0;
    let enemyTotal = 0;
    for (const a of this.actors) {
      if (a.team === 'player') {
        playerTotal += 1;
        if (a.alive) playerAlive += 1;
      } else {
        enemyTotal += 1;
        if (a.alive) enemyAlive += 1;
      }
    }
    return {
      phase: this.phase,
      elapsedSec: this.elapsedSec,
      gridCols: GRID_COLS,
      gridRows: GRID_ROWS,
      playerAlive,
      playerTotal,
      enemyAlive,
      enemyTotal,
      actors: this.actors.map((a) => a.toSnapshot()),
      projectiles: this.projectiles.getSnapshots(),
    };
  }
}
