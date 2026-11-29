import { SURVIVAL_MAX_STANDARD_WAVE, type SurvivalModeKind } from '../data/survival.data';
import { BattleEventBus, type BattleEvent } from '../shared/events';
import type { CampaignSaveV2, RoundSnapshot, SquadSpeed, Team } from '../shared/types';
import { handleActorDeath, type PendingRaiseEntry } from './combat/DeathAndSummonEffects';
import { ProjectileSim } from './combat/ProjectileSim';
import { buildAuraAttackLookup } from './combat/SpellAndAura';
import { applyBattleStartEffects, processTurnTimedEffects, syncDynamicChargeAuras } from './combat/StartAndTimedEffects';
import { applyOnKillTriggers, lockTargetsForNewTurn, resolveSimultaneousTurnAttacks, triggerTurnAttackAnimations } from './combat/TurnCombatResolver';
import { buildPlayerDeployPlan, deployTeamToGrid, type DeployEntry } from './squads/ArmyDeployer';
import { BattleGrid } from './squads/BattleGrid';
import { BattleArmySim } from './squads/BattleSquadSim';
import { buildSurvivalSnapshot, MARCH_OFFSET_X, spawnSurvivalEnemyWave, WAVE_TRANSITION_SEC } from './squads/SurvivalWaveHelper';
import type { GridActor } from './units/GridActor';

const TURN_DURATION_SEC = 1.0;
const ATTACK_ANIM_PHASE_RATIO = 15 / 36;
const HIT_PHASE_RATIO = 30 / 36;

export class SurvivalSimulation {
  public readonly events = new BattleEventBus();
  private readonly grid = new BattleGrid();
  private readonly projectiles = new ProjectileSim();
  private readonly actors: GridActor[] = [];
  private readonly pendingRaises: PendingRaiseEntry[] = [];
  private readonly rng: () => number;
  private readonly endless: boolean;

  public readonly army1: BattleArmySim;
  public army2!: BattleArmySim;

  private phase: RoundSnapshot['phase'] = 'ready';
  private forcedLosingTeam: Team | null = null;
  private elapsedSec = 0;
  private turnElapsed = 0;
  private turnStarted = false;
  private attackAnimTriggeredThisTurn = false;
  private hitsResolvedThisTurn = false;
  private idleTurns = 0;
  private wave = 1;
  private waveTransitionSec = 0;
  private marchTargets: Array<{ actor: GridActor; targetX: number }> = [];

  constructor(
    playerSave: CampaignSaveV2,
    mode: SurvivalModeKind,
    rng: () => number = Math.random,
    playerPlanOverride?: { entries: DeployEntry[]; speeds: SquadSpeed[] },
  ) {
    this.endless = mode === 'endless';
    this.rng = rng;

    const playerPlan = playerPlanOverride ?? buildPlayerDeployPlan(playerSave);
    const playerActors = deployTeamToGrid(this.grid, 'player', playerPlan.entries);
    this.actors.push(...playerActors);
    this.army1 = new BattleArmySim('player', playerActors, playerPlan.speeds, true);
    applyBattleStartEffects(playerActors);

    this.spawnWave(1, false);
  }

  private spawnWave(waveNum: number, withMarchIn: boolean): void {
    this.wave = waveNum;
    this.turnElapsed = 0;
    this.turnStarted = false;
    this.attackAnimTriggeredThisTurn = false;
    this.hitsResolvedThisTurn = false;
    this.idleTurns = 0;
    this.forcedLosingTeam = null;

    const res = spawnSurvivalEnemyWave({
      waveNum,
      withMarchIn,
      actors: this.actors,
      grid: this.grid,
      army1: this.army1,
      pendingRaises: this.pendingRaises,
      projectiles: this.projectiles,
      rng: this.rng,
    });
    this.army2 = res.army2;
    this.marchTargets = res.marchTargets;
    this.waveTransitionSec = withMarchIn ? WAVE_TRANSITION_SEC : 0;
    if (withMarchIn) this.events.emit({ type: 'wave_start', wave: waveNum });
  }

  public startBattle(): void {
    if (this.phase === 'ready') {
      this.phase = 'running';
      this.events.emit({ type: 'wave_start', wave: this.wave });
    }
  }

  public step(dt: number): void {
    if (this.phase !== 'running' || dt <= 0) return;
    const stepDt = Math.min(dt, 0.1);
    this.elapsedSec += stepDt;

    if (this.waveTransitionSec > 0) {
      this.waveTransitionSec = Math.max(0, this.waveTransitionSec - stepDt);
      const ratio = this.waveTransitionSec / WAVE_TRANSITION_SEC;
      for (const m of this.marchTargets) {
        m.actor.x = m.targetX + MARCH_OFFSET_X * ratio;
        m.actor.state = ratio > 0 ? 'move' : 'idle';
      }
      if (this.waveTransitionSec === 0) this.marchTargets = [];
      return;
    }

    for (const actor of this.actors) {
      if (actor.alive && actor.attackFlash > 0) actor.attackFlash = Math.max(0, actor.attackFlash - stepDt);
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
        actors: this.actors, grid: this.grid, projectiles: this.projectiles, events: this.events,
        army1: this.army1, army2: this.army2, pendingRaises: this.pendingRaises,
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
    if (c1 || c2) {
      for (const sq of this.army1.squadQueue) sq.inBattleField = false;
      for (const sq of this.army2.squadQueue) sq.inBattleField = false;
    }
    this.checkOutcome();
    if (this.phase !== 'running' || this.waveTransitionSec > 0) return;

    for (const actor of this.actors) {
      if (actor.alive) actor.beginTurn();
    }

    if (this.idleTurns >= 3) {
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

  private checkOutcome(): void {
    // Match SWF CheckAllUnitsDead: do not keep wave/battle alive on pending raises alone
    // (prevents infinite arm_immortalarmor raise loops when all living units are dead).
    const pAlive = this.actors.some((a) => a.team === 'player' && a.alive);
    const eAlive = this.actors.some((a) => a.team === 'enemy' && a.alive);

    if (this.forcedLosingTeam === 'player' || !pAlive) {
      this.phase = 'defeat';
      this.events.emit({ type: 'battle_end', outcome: 'defeat' });
      return;
    }
    if (this.forcedLosingTeam === 'enemy' || !eAlive) {
      if (!this.endless && this.wave >= SURVIVAL_MAX_STANDARD_WAVE) {
        this.phase = 'victory';
        this.events.emit({ type: 'battle_end', outcome: 'victory' });
      } else {
        this.spawnWave(this.wave + 1, true);
      }
    }
  }

  public drainEvents(): BattleEvent[] {
    return this.events.drain();
  }

  public getSnapshot(): RoundSnapshot {
    return buildSurvivalSnapshot({
      phase: this.phase,
      elapsedSec: this.elapsedSec,
      actors: this.actors,
      projectiles: this.projectiles.getSnapshots(),
      wave: this.wave,
      endless: this.endless,
      waveTransitionSec: this.waveTransitionSec,
    });
  }
}
