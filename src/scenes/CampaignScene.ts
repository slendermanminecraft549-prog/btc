import Phaser from 'phaser';
import {
  CHAPTERS,
  getCampaignStage,
  getChapterMeta,
  getStagesForChapterAct,
} from '../data/campaign.data';
import { t } from '../i18n';
import { gameAudio } from '../rendering/AudioManager';
import { renderCampaignBriefingBar } from '../rendering/CampaignBriefingBar';
import { renderCampaignStageGrid } from '../rendering/CampaignStageGrid';
import { showDailyRewardModal } from '../rendering/DailyRewardModal';
import { createMedievalButton, drawPanel } from '../rendering/MedievalUi';
import { UI_FONT } from '../rendering/SwfAssetCatalog';
import { renderTopMenuBar } from '../rendering/TopMenuBar';
import { showTutorialIfNeeded } from '../rendering/TutorialModal';
import { resumeGuidedTutorialInScene } from '../rendering/TutorialOverlay';
import { GUIDED_TUTORIAL_STEPS } from '../rendering/TutorialStepsData';
import { fitTextToWidth, UI_THEME } from '../rendering/UiTheme';
import { drawFullBleedBackground } from '../rendering/ViewportManager';
import type { CampaignSaveV2, ChapterId } from '../shared/types';
import type { CampaignManager } from '../simulation/economy/CampaignManager';
import {
  ensureChapterProgress,
  isActUnlocked,
  isStageUnlocked,
} from '../simulation/economy/CampaignProgressHelper';
import { canClaimDailyReward } from '../simulation/economy/DailyRewardManager';
import { SaveManager } from '../simulation/economy/SaveManager';
import {
  clearActiveTutorial,
  getActiveTutorial,
  getNextCampaignTutorial,
  markTutorialShown,
} from '../simulation/economy/TutorialManager';

interface CampaignSceneInitData {
  chapter?: ChapterId;
  act?: 1 | 2 | 3;
  stageId?: number;
}

export class CampaignScene extends Phaser.Scene {
  private activeChapter: ChapterId = 1;
  private activeAct: 1 | 2 | 3 = 1;
  private selectedStageId = 1;
  private scrollOffset = 0;
  private contentContainer!: Phaser.GameObjects.Container;

  constructor() {
    super({ key: 'CampaignScene' });
  }

  public init(data?: CampaignSceneInitData): void {
    if (data?.stageId) {
      const stg = getCampaignStage(data.stageId);
      this.selectedStageId = stg.id;
      this.activeChapter = data.chapter ?? stg.chapter;
      this.activeAct = data.act ?? stg.act;
    } else if (data?.chapter) {
      this.activeChapter = data.chapter;
      this.activeAct = data.act ?? 1;
    }
  }

  public create(): void {
    gameAudio.playMusic(this, 'MUSIC_INTERFACES', 0.32);
    const campaign = this.registry.get('campaign') as CampaignManager;
    const save = campaign.getSave();
    const prog = ensureChapterProgress(save);

    const cur = getCampaignStage(this.selectedStageId);
    if (cur.chapter !== this.activeChapter || !isStageUnlocked(save, cur)) {
      const targetStage = Math.max(1, prog[this.activeChapter]);
      const stages = getStagesForChapterAct(this.activeChapter, this.activeAct);
      const latest = [...stages].reverse().find((s) => s.chapterStage <= targetStage);
      this.selectedStageId = (latest ?? stages[0]).id;
      this.activeAct = getCampaignStage(this.selectedStageId).act;
    }

    drawFullBleedBackground(this, 'bg_stone_ui', 0x0e1014, 0.22);
    this.contentContainer = this.add.container(0, 0);
    this.scrollToSelectedStage();
    this.refresh();

    const checkTuto = () => {
      const active = getActiveTutorial();
      if (active) {
        const steps = GUIDED_TUTORIAL_STEPS[active.id];
        const cur = steps?.[active.step];
        // Returning to CampaignScene completes final "Back to Campaign" step
        if (steps && cur && cur.scene !== 'CampaignScene' && active.step === steps.length - 1) {
          clearActiveTutorial();
          campaign.mutate((s) => markTutorialShown(s, active.id));
          SaveManager.save(campaign);
        } else if (resumeGuidedTutorialInScene(this, campaign)) {
          return;
        }
      }
      const nextTuto = getNextCampaignTutorial(campaign.getSave());
      if (nextTuto) showTutorialIfNeeded(this, campaign, nextTuto);
    };
    if (canClaimDailyReward(campaign.getSave())) {
      showDailyRewardModal(this, campaign, () => {
        this.refresh();
        checkTuto();
      });
    } else {
      checkTuto();
    }
  }

  private refresh(): void {
    this.contentContainer.destroy(true);
    this.contentContainer = this.add.container(0, 0);

    const campaign = this.registry.get('campaign') as CampaignManager;
    const save = campaign.getSave();
    renderTopMenuBar(this, save, 'campaign', this.contentContainer);

    const chMeta = getChapterMeta(this.activeChapter);
    const headerBar = drawPanel(this, 400, 88, 768, 44, {
      fill: UI_THEME.bgPanel,
      border: UI_THEME.borderSlate,
      radius: 8,
    });
    const prevBtn = createMedievalButton(this, 40, 88, 32, 30, '<', () => this.cycleChapter(-1, save), {
      variant: 'secondary',
      fontSize: '14px',
    });
    const chTitle = this.add
      .text(172, 88, t(chMeta.nameKey), {
        fontFamily: UI_FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: UI_THEME.goldText,
        stroke: '#0a0c0f',
        strokeThickness: 2.5,
      })
      .setOrigin(0.5);
    fitTextToWidth(chTitle, 214);
    const nextBtn = createMedievalButton(this, 304, 88, 32, 30, '>', () => this.cycleChapter(1, save), {
      variant: 'secondary',
      fontSize: '14px',
    });

    this.contentContainer.add([headerBar, prevBtn.container, chTitle, nextBtn.container]);

    if (chMeta.acts.length > 1) {
      chMeta.acts.forEach((actNum, i) => {
        const unlocked = isActUnlocked(save, this.activeChapter, actNum);
        const btn = createMedievalButton(
          this,
          380 + i * 94,
          88,
          88,
          30,
          unlocked ? t(`camp.act${actNum}`) : t(`camp.act${actNum}Locked`),
          () => this.switchAct(actNum, save),
          { variant: 'tab', fontSize: '11px', disabled: !unlocked },
        );
        btn.setActive(this.activeAct === actNum);
        this.contentContainer.add(btn.container);
      });
    } else {
      const badge = drawPanel(this, 474, 88, 250, 30, {
        fill: UI_THEME.bgCard,
        border: UI_THEME.borderSlate,
        radius: 6,
      });
      const badgeTxt = this.add
        .text(474, 88, t('camp.chapterBadge', { ch: chMeta.id, count: chMeta.totalStages }), {
          fontFamily: UI_FONT,
          fontSize: '11px',
          fontStyle: 'bold',
          color: UI_THEME.textPrimary,
        })
        .setOrigin(0.5);
      fitTextToWidth(badgeTxt, 232);
      this.contentContainer.add([badge, badgeTxt]);
    }

    const survBtn = createMedievalButton(
      this,
      708,
      88,
      134,
      32,
      t('nav.survival'),
      () => this.scene.start('SurvivalSelectScene'),
      { variant: 'danger', fontSize: '11px' },
    );
    this.contentContainer.add(survBtn.container);

    const stages = getStagesForChapterAct(this.activeChapter, this.activeAct);
    const maxOffset = Math.max(0, stages.length - 4);
    this.scrollOffset = Math.max(0, Math.min(maxOffset, this.scrollOffset));

    renderCampaignStageGrid(
      this,
      this.contentContainer,
      stages,
      save,
      this.selectedStageId,
      this.scrollOffset,
      (nextOffset) => { this.scrollOffset = nextOffset; this.refresh(); },
      (stageId) => { this.selectedStageId = stageId; this.refresh(); },
    );

    renderCampaignBriefingBar(
      this,
      this.contentContainer,
      this.selectedStageId,
      save,
      (stageId) => this.scene.start('StoryScene', { stageId }),
      (stageId) => this.scene.start('StoryScene', { stageId }),
    );
  }

  private cycleChapter(dir: -1 | 1, save: CampaignSaveV2): void {
    const idx = CHAPTERS.findIndex((c) => c.id === this.activeChapter);
    const nextIdx = (idx + dir + CHAPTERS.length) % CHAPTERS.length;
    this.activeChapter = CHAPTERS[nextIdx].id;
    const acts = CHAPTERS[nextIdx].acts;
    const prog = ensureChapterProgress(save);
    let targetAct: 1 | 2 | 3 = acts[0];
    for (const a of acts) {
      if (isActUnlocked(save, this.activeChapter, a)) {
        const list = getStagesForChapterAct(this.activeChapter, a);
        if (list.some((s) => s.chapterStage <= prog[this.activeChapter])) targetAct = a;
      }
    }
    this.switchAct(targetAct, save);
  }

  private scrollToSelectedStage(): void {
    const stages = getStagesForChapterAct(this.activeChapter, this.activeAct);
    const selIdx = stages.findIndex((s) => s.id === this.selectedStageId);
    if (selIdx >= 0) {
      this.scrollOffset = Math.max(0, Math.min(Math.max(0, stages.length - 4), selIdx - 3));
    }
  }

  private switchAct(act: 1 | 2 | 3, save: CampaignSaveV2): void {
    this.activeAct = act;
    this.scrollOffset = 0;
    const stages = getStagesForChapterAct(this.activeChapter, act);
    const latest = [...stages].reverse().find((s) => isStageUnlocked(save, s));
    this.selectedStageId = (latest ?? stages[0]).id;
    this.scrollToSelectedStage();
    this.refresh();
  }
}
