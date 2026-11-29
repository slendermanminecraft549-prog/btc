import Phaser from 'phaser';
import { getAct1Stage } from '../data/act1.data';
import { buildSurvivalStageMeta, type SurvivalModeKind } from '../data/survival.data';
import { ActorBoardRenderer } from '../rendering/ActorBoardRenderer';
import { gameAudio, type MusicKey } from '../rendering/AudioManager';
import { collectMarchSfx } from '../rendering/BattleSfxMapper';
import { ensureSvgTexture } from '../rendering/DynamicSvgLoader';
import { showCampaignOutcomeModal, showSurvivalOutcomeModal } from '../rendering/BattleOutcomeModal';
import { openBattleLogModal } from '../rendering/BattleLogModal';
import { BattlePlaybackHud } from '../rendering/BattlePlaybackHud';
import { showTutorialIfNeeded } from '../rendering/TutorialModal';
import { destroyActiveTutorialOverlay } from '../rendering/TutorialOverlay';
import { GridBoardView, WORLD_WIDTH } from '../rendering/GridBoardView';
import { tryInspectBattleActorAt } from '../rendering/UnitDescriptionModal';
import { buildArenaBattleSimulation, buildArenaStageMeta, showArenaOutcomeModal, showWaveBannerOverlay } from '../rendering/modes/ArenaOutcomeHelper';
import { openSettingsModal } from '../rendering/settings/SettingsModal';
import type { BattleEvent } from '../shared/events';
import type { ActStageDef, ArenaBattleConfig, BattlefieldTheme, RoundSnapshot } from '../shared/types';
import { BattleLogRecorder } from '../simulation/combat/BattleLogRecorder';
import { RoundSimulation } from '../simulation/RoundSimulation';
import { SurvivalSimulation } from '../simulation/SurvivalSimulation';
import type { CampaignManager } from '../simulation/economy/CampaignManager';
import { SaveManager } from '../simulation/economy/SaveManager';
import { clearActiveTutorial, getActiveTutorial, markTutorialShown } from '../simulation/economy/TutorialManager';

const MAX_SUBSTEP = 1 / 60;
const BATTLE_TRACKS: MusicKey[] = ['MUSIC_INGAME_1', 'MUSIC_INGAME_2', 'MUSIC_INGAME_3', 'MUSIC_INGAME_4'];

interface BattleSceneInitData {
  stageId?: number;
  mode?: 'campaign' | 'survival' | 'arena';
  survivalMode?: SurvivalModeKind;
  theme?: BattlefieldTheme;
  arenaConfig?: ArenaBattleConfig;
}

export class BattleFieldScene extends Phaser.Scene {
  private campaign!: CampaignManager;
  private stage!: ActStageDef;
  private isSurvival = false;
  private survivalMode: SurvivalModeKind = 'endless';
  private survivalTheme: BattlefieldTheme = 'valley';
  private arenaConfig: ArenaBattleConfig | null = null;
  private simulation!: RoundSimulation | SurvivalSimulation;
  private boardView!: GridBoardView;
  private actorRenderer!: ActorBoardRenderer;
  private hud!: BattlePlaybackHud;
  private logRecorder = new BattleLogRecorder();
  private paused = false;
  private speedMult: 1 | 2 | 4 = 1;
  private modalShown = false;
  private inspectModalOpen = false;
  private dragging = false;
  private dragLastX = 0;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;

  constructor() { super({ key: 'BattleFieldScene' }); }

  public init(data: BattleSceneInitData): void {
    this.arenaConfig = data.arenaConfig ?? null;
    this.isSurvival = data.mode === 'survival' || this.arenaConfig?.kind === 'coop_survival';
    this.survivalMode = data.survivalMode ?? 'endless';
    this.survivalTheme = data.theme ?? 'valley';
    this.stage = this.arenaConfig
      ? buildArenaStageMeta(this.arenaConfig)
      : this.isSurvival
        ? buildSurvivalStageMeta(this.survivalMode, this.survivalTheme, 1)
        : getAct1Stage(data.stageId ?? 1);
    this.paused = false;
    this.speedMult = 1;
    this.modalShown = false;
    this.inspectModalOpen = false;
    this.dragging = false;
    this.logRecorder.clear();
  }

  public create(): void {
    this.campaign = this.registry.get('campaign') as CampaignManager;
    const save = this.campaign.getSave();
    this.simulation = this.arenaConfig
      ? buildArenaBattleSimulation(save, this.arenaConfig, this.survivalMode)
      : this.isSurvival
        ? new SurvivalSimulation(save, this.survivalMode)
        : new RoundSimulation(save, this.stage);
    const trackIdx = this.isSurvival ? 2 : (Math.max(1, this.stage.id) - 1) % BATTLE_TRACKS.length;
    gameAudio.playMusic(this, BATTLE_TRACKS[trackIdx], 0.3);
    gameAudio.preloadBattleSfx(this);
    ensureSvgTexture(this, 'vec_larva', 'assets/vectors/ANIM_LARVA/f000.svg');
    ensureSvgTexture(this, 'vec_proj_arrow', 'assets/rig_parts/ASSET_WEAPON/f099.svg');

    this.boardView = new GridBoardView(this, this.stage);
    this.actorRenderer = new ActorBoardRenderer(this);
    this.hud = new BattlePlaybackHud(this, this.stage, {
      onPlayOrPause: () => this.togglePlayPause(),
      onSetSpeed: (mult) => { this.speedMult = mult; },
      onBackToFormation: () => this.scene.start('ArmyFormationScene'),
      onConcede: () => this.handleConcede(),
      onOpenSettings: () => this.openBattleSettings(),
      onOpenLog: () => this.openBattleLog(),
    }, save.flag, this.arenaConfig?.opponent?.flag);

    this.bindInput();
    const snap = this.simulation.getSnapshot();
    this.actorRenderer.sync(snap, 0);
    if (showTutorialIfNeeded(this, this.campaign, 'TUTORIAL_INGAME', () => { this.paused = false; })) this.paused = true;
    this.hud.sync(snap, this.paused, this.speedMult);
  }

  private openBattleSettings(): void {
    const wasPaused = this.paused;
    this.paused = true;
    openSettingsModal(this, { inBattle: true, onClose: () => { this.paused = wasPaused; }, onLanguageChanged: () => { this.hud.refreshLocale(this.stage); } });
  }

  private openBattleLog(): void {
    if (this.modalShown || this.inspectModalOpen) return;
    const wasPaused = this.paused;
    this.paused = true;
    this.inspectModalOpen = true;
    openBattleLogModal(this, this.logRecorder, () => {
      this.inspectModalOpen = false;
      this.paused = wasPaused;
    });
  }

  private handleConcede(): void {
    if (!this.isSurvival) {
      if (this.arenaConfig) this.scene.start('BattleSelectionScene', { panel: this.arenaConfig.returnPanel });
      else this.scene.start('CampaignScene', { stageId: this.stage.id });
      return;
    }
    const snap = this.simulation.getSnapshot();
    if (snap.phase === 'running' && !this.modalShown) {
      this.modalShown = true;
      this.showOutcomeModal('defeat', snap);
    } else if (!this.modalShown) {
      if (this.arenaConfig) this.scene.start('BattleSelectionScene', { panel: this.arenaConfig.returnPanel });
      else this.scene.start('SurvivalSelectScene');
    }
  }

  private togglePlayPause(): void {
    const activeTuto = getActiveTutorial();
    if (activeTuto?.id === 'TUTORIAL_INGAME') {
      destroyActiveTutorialOverlay(this);
      clearActiveTutorial();
      this.campaign.mutate((s) => markTutorialShown(s, 'TUTORIAL_INGAME'));
      SaveManager.save(this.campaign);
      this.paused = false;
    }
    const snap = this.simulation.getSnapshot();
    if (snap.phase === 'ready') {
      for (const sfx of collectMarchSfx(snap.actors)) {
        gameAudio.playSfx(this, sfx, 0.45);
      }
      this.simulation.startBattle();
      this.paused = false;
    } else if (snap.phase === 'running') {
      this.paused = !this.paused;
      if (this.paused) gameAudio.stopLoopSfx();
    }
  }

  private bindInput(): void {
    let downX = 0;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.y > 90) { this.dragging = true; this.dragLastX = p.x; downX = p.x; }
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.dragging || !p.isDown) { this.dragging = false; return; }
      const dx = this.dragLastX - p.x; this.dragLastX = p.x; this.boardView.panBy(dx);
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      const wasDrag = Math.abs(p.x - downX) > 6;
      this.dragging = false;
      if (!wasDrag && p.worldY > 90 && !this.modalShown && !this.inspectModalOpen) {
        const wasPaused = this.paused;
        tryInspectBattleActorAt(
          this, this.simulation.getSnapshot(), p.worldX, p.worldY,
          () => { this.inspectModalOpen = true; this.paused = true; },
          () => { this.inspectModalOpen = false; this.paused = wasPaused; },
        );
      }
    });

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.input.keyboard.on('keydown-SPACE', () => this.togglePlayPause());
    }
  }

  public update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs / 1000, 0.05);
    if (this.cursors?.left.isDown) this.boardView.panBy(-480 * dt);
    if (this.cursors?.right.isDown) this.boardView.panBy(480 * dt);

    if (!this.paused && !this.modalShown) {
      let remaining = dt * this.speedMult;
      while (remaining > 0) {
        const step = Math.min(remaining, MAX_SUBSTEP);
        this.simulation.step(step);
        remaining -= step;
      }
    }

    const events = this.simulation.drainEvents();
    this.handleSceneEvents(events);
    this.actorRenderer.handleEvents(events);

    const snap = this.simulation.getSnapshot();
    this.logRecorder.ingest(events, snap);
    if (!this.paused && snap.phase === 'running' && snap.actors.some((a) => a.alive && a.state === 'attack')) {
      gameAudio.startLoopSfx(this, 'SFX_MELEELOOP', 0.22);
    } else {
      gameAudio.stopLoopSfx();
    }
    this.actorRenderer.sync(snap, this.paused ? 0 : dt * this.speedMult);
    this.hud.sync(snap, this.paused, this.speedMult);
    this.boardView.updateCamera(dt, this.computeFocusX(snap));

    if (snap.phase !== 'ready' && snap.phase !== 'running' && !this.modalShown) {
      this.modalShown = true;
      this.showOutcomeModal(snap.phase, snap);
    }
  }

  private handleSceneEvents(events: BattleEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'wave_start') {
        gameAudio.playSfx(this, 'SFX_THUNDERSTORMSTAFF', 0.45);
        showWaveBannerOverlay(this, ev.wave);
      }
    }
  }

  private computeFocusX(snap: RoundSnapshot): number {
    const pAlive = snap.actors.filter((a) => a.team === 'player' && a.alive);
    const eAlive = snap.actors.filter((a) => a.team === 'enemy' && a.alive);
    if (pAlive.length > 0 && eAlive.length > 0) {
      const pFront = Math.max(...pAlive.map((a) => a.x));
      const eFront = Math.min(...eAlive.map((a) => a.x));
      return (pFront + eFront) / 2;
    }
    const anyActor = pAlive[0] ?? eAlive[0];
    return anyActor ? anyActor.x : WORLD_WIDTH / 2;
  }

  private showOutcomeModal(outcome: 'victory' | 'defeat' | 'draw', snap: RoundSnapshot): void {
    gameAudio.stopLoopSfx();
    gameAudio.stopMusic();
    gameAudio.playSfx(this, outcome === 'victory' ? 'STINGER_WIN' : 'STINGER_LOSE', 0.55);
    if (this.arenaConfig) {
      showArenaOutcomeModal(this, this.campaign, this.arenaConfig, outcome, snap);
      return;
    }
    if (this.isSurvival) {
      const grant = this.campaign.applySurvivalResult(snap.survivalWave ?? 1, outcome === 'victory');
      SaveManager.save(this.campaign);
      showSurvivalOutcomeModal(this, grant, () =>
        this.scene.start('BattleFieldScene', {
          mode: 'survival',
          survivalMode: this.survivalMode,
          theme: this.survivalTheme,
        }),
      );
      return;
    }

    const grant = outcome === 'victory' ? this.campaign.applyStageVictory(this.stage) : null;
    const consolation = outcome === 'victory' ? 0 : this.campaign.applyStageDefeat(false);
    if (grant || consolation > 0) SaveManager.save(this.campaign);
    showCampaignOutcomeModal(this, this.stage, outcome, grant, consolation);
  }
}
