import Phaser from 'phaser';
import {
  SURVIVAL_THEMES,
  SURVIVAL_WAVES,
  type SurvivalModeKind,
} from '../data/survival.data';
import { getThemeName, t } from '../i18n';
import { gameAudio } from '../rendering/AudioManager';
import { openPreBattleInfoModal } from '../rendering/PreBattleInfoModal';
import { createMedievalButton, drawParchmentPanel } from '../rendering/MedievalUi';
import { UI_FONT } from '../rendering/SwfAssetCatalog';
import { renderTopMenuBar } from '../rendering/TopMenuBar';
import { drawFullBleedBackground } from '../rendering/ViewportManager';
import type { CampaignManager } from '../simulation/economy/CampaignManager';
import { SaveManager } from '../simulation/economy/SaveManager';
import { ensureSaveArmies, getUsedArmyPoints, isArmySlotUnlocked } from '../simulation/economy/SquadGridPlacer';

export class SurvivalSelectScene extends Phaser.Scene {
  private campaign!: CampaignManager;
  private contentContainer!: Phaser.GameObjects.Container;
  private selectedMode: SurvivalModeKind = 'endless';
  private selectedThemeIdx = 0;

  constructor() {
    super({ key: 'SurvivalSelectScene' });
  }

  public create(): void {
    gameAudio.playMusic(this, 'MUSIC_INTERFACES', 0.32);
    this.campaign = this.registry.get('campaign') as CampaignManager;
    drawFullBleedBackground(this, 'bg_campaign', 0x171115, 0.28, 0x120d10);
    this.contentContainer = this.add.container(0, 0);
    this.refresh();
  }

  private refresh(): void {
    this.contentContainer.destroy(true);
    this.contentContainer = this.add.container(0, 0);

    const save = this.campaign.getSave();
    const armies = ensureSaveArmies(save);
    const currentIdx = Math.min(3, save.activeArmyIndex ?? 0);
    if ((save.activeArmyIndex ?? 0) !== currentIdx) {
      this.campaign.selectArmyPreset(currentIdx);
      SaveManager.save(this.campaign);
    }

    renderTopMenuBar(this, save, 'survival', this.contentContainer);

    const bestWave = save.bestSurvivalWave ?? 0;
    const totalSwfArmies = SURVIVAL_WAVES.reduce((s, w) => s + w.length, 0);

    const banner = drawParchmentPanel(this, 400, 102, 740, 62, 0x241819, 0xd4ad5e, 0.95);
    const titleTxt = this.add
      .text(400, 90, t('surv.title'), {
        fontFamily: UI_FONT,
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#ffe07d',
      })
      .setOrigin(0.5);
    const subTxt = this.add
      .text(
        400,
        116,
        t('surv.subtitle', { best: bestWave, total: totalSwfArmies }),
        { fontFamily: UI_FONT, fontSize: '12px', color: '#dfd2bc' },
      )
      .setOrigin(0.5);
    this.contentContainer.add([banner, titleTxt, subTxt]);

    const leftPanel = drawParchmentPanel(this, 238, 304, 416, 308, 0x1f1713, 0xc49c54, 0.95);
    const armyHdr = this.add
      .text(238, 174, t('surv.armyHdr'), {
        fontFamily: UI_FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffe082',
      })
      .setOrigin(0.5);
    this.contentContainer.add([leftPanel, armyHdr]);

    let selectedUnitCount = 0;
    for (let i = 0; i < 4; i += 1) {
      const unlocked = isArmySlotUnlocked(save, i);
      const preset = armies[i];
      const unitCount = preset.squads.reduce((s, sq) => s + sq.length, 0);
      const usedPts = getUsedArmyPoints(save, preset);
      if (i === currentIdx) selectedUnitCount = unitCount;

      const label = unlocked ? t('surv.presetBtn', { name: preset.name, count: unitCount, pts: usedPts }) : `${preset.name}`;
      const btn = createMedievalButton(
        this,
        238,
        226 + i * 54,
        368,
        42,
        label,
        () => {
          if (!unlocked) return;
          this.campaign.selectArmyPreset(i);
          SaveManager.save(this.campaign);
          this.refresh();
        },
        {
          bg: !unlocked ? 0x1a1412 : unitCount > 0 ? 0x3d2c20 : 0x2b201c,
          hover: 0x5c422f,
          fontSize: '12px',
          disabled: !unlocked,
        },
      );
      btn.setActive(unlocked && i === currentIdx);
      this.contentContainer.add(btn.container);
    }

    const formShortcut = createMedievalButton(
      this,
      238,
      432,
      220,
      30,
      t('surv.editFormation'),
      () => this.scene.start('ArmyFormationScene'),
      { bg: 0x3b592c, hover: 0x4f783b, fontSize: '11px' },
    );
    this.contentContainer.add(formShortcut.container);

    const rightPanel = drawParchmentPanel(this, 594, 304, 312, 308, 0x1f1713, 0xc49c54, 0.95);
    const modeHdr = this.add
      .text(594, 174, t('surv.rulesHdr'), {
        fontFamily: UI_FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffe082',
      })
      .setOrigin(0.5);
    this.contentContainer.add([rightPanel, modeHdr]);

    const endlessBtn = createMedievalButton(
      this,
      594,
      218,
      268,
      38,
      t('surv.modeEndless'),
      () => {
        this.selectedMode = 'endless';
        this.refresh();
      },
      { bg: 0x5c2b29, hover: 0x7d3b38, fontSize: '12px' },
    );
    endlessBtn.setActive(this.selectedMode === 'endless');

    const stdBtn = createMedievalButton(
      this,
      594,
      264,
      268,
      38,
      t('surv.modeStandard'),
      () => {
        this.selectedMode = 'standard20';
        this.refresh();
      },
      { bg: 0x3b3024, hover: 0x594836, fontSize: '12px' },
    );
    stdBtn.setActive(this.selectedMode === 'standard20');

    const curTheme = SURVIVAL_THEMES[this.selectedThemeIdx % SURVIVAL_THEMES.length];
    const mapBtn = createMedievalButton(
      this,
      594,
      318,
      268,
      34,
      t('surv.mapBtn', { theme: getThemeName(curTheme) }),
      () => {
        this.selectedThemeIdx = (this.selectedThemeIdx + 1) % SURVIVAL_THEMES.length;
        this.refresh();
      },
      { bg: 0x2d3f4f, hover: 0x3d566b, fontSize: '12px' },
    );

    const rulesTxt = this.add
      .text(
        594,
        396,
        t('surv.rulesBody'),
        {
          fontFamily: UI_FONT,
          fontSize: '11px',
          color: '#ded0bc',
          lineSpacing: 5,
          wordWrap: { width: 276 },
        },
      )
      .setOrigin(0.5);

    this.contentContainer.add([endlessBtn.container, stdBtn.container, mapBtn.container, rulesTxt]);

    const canStart = selectedUnitCount > 0;
    const startBtn = createMedievalButton(
      this,
      400,
      516,
      320,
      50,
      canStart ? t('surv.startBtn') : t('surv.emptyArmy'),
      () => {
        if (!canStart) return;
        const modeTitle = this.selectedMode === 'endless' ? t('surv.modeEndless') : t('surv.modeStandard');
        const waveCount = this.selectedMode === 'endless' ? '∞' : '20';
        openPreBattleInfoModal(this, {
          save,
          title: `${modeTitle} (${getThemeName(curTheme)})`,
          enemySummaryOverride: {
            name: `${modeTitle}`,
            pts: 500,
            units: SURVIVAL_WAVES[0]?.length ?? 1,
            squads: 1,
            totalDef: 0,
            totalAtk: 0,
            rosterLines: [`• Waves: ${waveCount}`, `• Map: ${getThemeName(curTheme)}`, `• Army presets: ${totalSwfArmies}`],
          },
          onFight: () => {
            this.scene.start('BattleFieldScene', {
              mode: 'survival',
              survivalMode: this.selectedMode,
              theme: curTheme,
            });
          },
        });
      },
      {
        bg: 0x82341c,
        hover: 0xab4526,
        fontSize: '16px',
        disabled: !canStart,
      },
    );
    this.contentContainer.add(startBtn.container);
  }
}
