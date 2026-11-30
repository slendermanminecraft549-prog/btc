import Phaser from 'phaser';
import { gameAudio } from '../rendering/AudioManager';
import {
  renderBattleModeMenuPanel,
} from '../rendering/modes/BattleModeMenuPanel';
import { renderClassicPvpPanel } from '../rendering/modes/ClassicPvpPanelView';
import { openFightAStringModal } from '../rendering/modes/FightAStringModal';
import { renderFriendListSidebar } from '../rendering/modes/FriendListPanelView';
import {
  openAddFriendModal,
  openFriendArmySelectModal,
} from '../rendering/modes/FriendModals';
import { openRankedMatchModal } from '../rendering/modes/RankedMatchModal';
import {
  renderSurvivalCoopPanel,
  type CoopUiState,
} from '../rendering/modes/SurvivalCoopPanelView';
import { renderTournamentPanel } from '../rendering/modes/TournamentPanelView';
import { renderTowerPanel } from '../rendering/modes/TowerPanelView';
import { renderTopMenuBar } from '../rendering/TopMenuBar';
import { showTutorialIfNeeded } from '../rendering/TutorialModal';
import { drawFullBleedBackground } from '../rendering/ViewportManager';
import type {
  ArenaBattleConfig,
  ArenaBattleKind,
  ArenaPanelId,
  OpponentArmySpec,
} from '../shared/types';
import type { CampaignManager } from '../simulation/economy/CampaignManager';
import { SaveManager } from '../simulation/economy/SaveManager';

interface BattleSelectionInitData {
  panel?: ArenaPanelId;
}

export class BattleSelectionScene extends Phaser.Scene {
  private campaign!: CampaignManager;
  private activePanel: ArenaPanelId = 'menu';
  private selectedArmy1000 = 0;
  private towerPage = 0;
  private friendScroll = 0;
  private coopState: CoopUiState = {
    friendIndex: 0,
    coopRow: 'front',
    survivalMode: 'standard20',
    theme: 'valley',
  };
  private contentContainer!: Phaser.GameObjects.Container;

  constructor() {
    super({ key: 'BattleSelectionScene' });
  }

  public init(data?: BattleSelectionInitData): void {
    this.activePanel = data?.panel ?? 'menu';
  }

  public create(): void {
    gameAudio.playMusic(this, 'MUSIC_INTERFACES', 0.34);
    this.campaign = this.registry.get('campaign') as CampaignManager;
    const activeIdx = this.campaign.getSave().activeArmyIndex ?? 0;
    if (activeIdx >= 0 && activeIdx <= 3) this.selectedArmy1000 = activeIdx;

    drawFullBleedBackground(this, 'bg_stone_ui', 0x1a1411, 0.14);
    this.contentContainer = this.add.container(0, 0);
    this.refresh();
    showTutorialIfNeeded(this, this.campaign, 'TUTORIAL_MULTIPLAYER');
  }

  private selectArmy1000(idx: number): void {
    this.selectedArmy1000 = idx;
    this.campaign.selectArmyPreset(idx);
    SaveManager.save(this.campaign);
    this.refresh();
  }

  private launchArenaBattle(config: ArenaBattleConfig): void {
    this.scene.start('BattleFieldScene', {
      mode: config.kind === 'coop_survival' ? 'survival' : 'arena',
      survivalMode: config.survivalMode ?? 'standard20',
      theme: config.theme ?? 'valley',
      arenaConfig: config,
    });
  }

  private confirmMatch(
    kind: ArenaBattleKind,
    playerArmyIndex: number,
    opponent: OpponentArmySpec,
    opts?: { tournamentStage?: number; towerFloor?: number; friendId?: string; returnPanel?: ArenaPanelId; searchDelayMs?: number },
  ): void {
    openRankedMatchModal(this, {
      save: this.campaign.getSave(),
      kind,
      playerArmyIndex,
      opponent,
      tournamentStage: opts?.tournamentStage,
      towerFloor: opts?.towerFloor,
      searchDelayMs: opts?.searchDelayMs ?? 0,
      onFight: () => {
        this.launchArenaBattle({
          kind,
          returnPanel: opts?.returnPanel ?? this.activePanel,
          playerArmyIndex,
          opponent,
          tournamentStage: opts?.tournamentStage,
          towerFloor: opts?.towerFloor,
          friendId: opts?.friendId,
        });
      },
    });
  }

  private refresh(): void {
    this.contentContainer.removeAll(true);
    const save = this.campaign.getSave();
    renderTopMenuBar(this, save, 'arena', this.contentContainer);

    if (this.activePanel === 'menu') {
      renderBattleModeMenuPanel(this, this.contentContainer, {
        onSelectPanel: (panel) => {
          this.activePanel = panel;
          this.refresh();
        },
        onOpenString: () => this.openStringBattle(),
      });
    } else if (this.activePanel === 'classic500' || this.activePanel === 'classic1000') {
      renderClassicPvpPanel(
        this,
        this.contentContainer,
        this.campaign,
        this.activePanel,
        this.selectedArmy1000,
        {
          onSelectArmy: (idx) => this.selectArmy1000(idx),
          onBack: () => {
            this.activePanel = 'menu';
            this.refresh();
          },
          onRefresh: () => this.refresh(),
          onMatchFound: (kind, armyIdx, opp) =>
            this.confirmMatch(kind, armyIdx, opp, { searchDelayMs: 420 }),
        },
      );
    } else if (this.activePanel === 'tournament') {
      renderTournamentPanel(this, this.contentContainer, this.campaign, this.selectedArmy1000, {
        onSelectArmy: (idx) => this.selectArmy1000(idx),
        onBack: () => {
          this.activePanel = 'menu';
          this.refresh();
        },
        onRefresh: () => this.refresh(),
        onFightStage: (stage, armyIdx, opp) =>
          this.confirmMatch('tournament', armyIdx, opp, {
            tournamentStage: stage,
            returnPanel: 'tournament',
          }),
      });
    } else if (this.activePanel === 'tower') {
      renderTowerPanel(this, this.contentContainer, this.campaign, this.selectedArmy1000, this.towerPage, {
        onSelectArmy: (idx) => this.selectArmy1000(idx),
        onPageChange: (nextPage) => {
          this.towerPage = Math.max(0, nextPage);
          this.refresh();
        },
        onBack: () => {
          this.activePanel = 'menu';
          this.refresh();
        },
        onFightFloor: (floor, armyIdx, opp) =>
          this.confirmMatch('tower', armyIdx, opp, {
            towerFloor: floor,
            returnPanel: 'tower',
          }),
      });
    } else {
      renderSurvivalCoopPanel(this, this.contentContainer, this.campaign, this.coopState, {
        onChangeState: (patch) => {
          this.coopState = { ...this.coopState, ...patch };
          this.refresh();
        },
        onBack: () => {
          this.activePanel = 'menu';
          this.refresh();
        },
        onStartCoop: (partner) => {
          this.launchArenaBattle({
            kind: 'coop_survival',
            returnPanel: 'coop_survival',
            playerArmyIndex: 4,
            opponent: partner,
            coopRow: this.coopState.coopRow,
            survivalMode: this.coopState.survivalMode,
            theme: this.coopState.theme,
          });
        },
      });
    }

    renderFriendListSidebar(this, this.contentContainer, this.campaign, this.friendScroll, {
      onScroll: (next) => {
        this.friendScroll = next;
        this.refresh();
      },
      onAddFriend: () => openAddFriendModal(this, this.campaign, () => this.refresh()),
      onOpenString: () => this.openStringBattle(),
      onChallengeFriend: (fr) =>
        openFriendArmySelectModal(this, this.campaign, fr, (opp, pArmyIdx) => {
          this.confirmMatch('friend', pArmyIdx, opp, { friendId: fr.id });
        }),
      onRefresh: () => this.refresh(),
    });
  }

  private openStringBattle(): void {
    openFightAStringModal(
      this,
      this.campaign,
      (opp, playerArmyIdx) => this.confirmMatch('string', playerArmyIdx, opp),
      () => this.refresh(),
    );
  }
}
