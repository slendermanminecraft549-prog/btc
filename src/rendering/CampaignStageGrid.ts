import Phaser from 'phaser';
import { getStageText, t } from '../i18n';
import type { ActStageDef, CampaignSaveV2 } from '../shared/types';
import { isStageUnlocked } from '../simulation/economy/CampaignProgressHelper';
import { GRINDING_GOLD_REWARD } from '../simulation/economy/DailyRewardManager';
import { gameAudio } from './AudioManager';
import { ensureImageTexture } from './DynamicSvgLoader';
import { createMedievalButton, drawPanel } from './MedievalUi';
import { UI_FONT } from './SwfAssetCatalog';
import { SWF_STAGE_PORTRAITS } from './SwfStageIcons';
import { fitTextToWidth, UI_THEME } from './UiTheme';
import { drawLockIcon } from './VectorIcons';

const ROWS_PER_PAGE = 4;

export function renderCampaignStageGrid(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  stages: ActStageDef[],
  save: CampaignSaveV2,
  selectedStageId: number,
  scrollOffset: number,
  onScroll: (nextOffset: number) => void,
  onSelectStage: (stageId: number) => void,
  onFightStage?: (stageId: number) => void,
): void {
  const listFrame = drawPanel(scene, 400, 282, 768, 326, {
    fill: UI_THEME.bgPanel,
    border: UI_THEME.borderSlate,
    radius: 10,
  });
  container.add(listFrame);

  const maxOffset = Math.max(0, stages.length - ROWS_PER_PAGE);
  const safeOffset = Math.max(0, Math.min(maxOffset, scrollOffset));
  const visible = stages.slice(safeOffset, safeOffset + ROWS_PER_PAGE);

  visible.forEach((stage, idx) => {
    const cy = 165 + idx * 76;
    const cleared = save.completedStages.includes(stage.id);
    const unlocked = isStageUnlocked(save, stage);
    const selected = stage.id === selectedStageId;

    const rowW = maxOffset > 0 ? 698 : 736;
    const rowX = maxOffset > 0 ? 378 : 400;
    const rowFill = !unlocked
      ? 0x13161c
      : selected
        ? 0x2b2619
        : cleared
          ? 0x16241d
          : UI_THEME.bgCard;
    const rowBorder = !unlocked
      ? 0x2c313b
      : selected
        ? UI_THEME.borderGoldBright
        : cleared
          ? 0x45805b
          : UI_THEME.borderSlate;

    const rowBg = scene.add.graphics();
    const drawRow = (hover: boolean) => {
      rowBg.clear();
      rowBg.fillStyle(hover && unlocked && !selected ? UI_THEME.bgCardHover : rowFill, 0.96);
      rowBg.fillRoundedRect(rowX - rowW / 2, cy - 32, rowW, 64, 7);
      rowBg.lineStyle(selected ? 2 : 1.3, hover && unlocked ? UI_THEME.borderGold : rowBorder, 1);
      rowBg.strokeRoundedRect(rowX - rowW / 2, cy - 32, rowW, 64, 7);
    };
    drawRow(false);

    const hit = scene.add.rectangle(rowX, cy, rowW, 64, 0xffffff, 0.001);
    if (unlocked) {
      hit.setInteractive({ useHandCursor: true });
      hit.on('pointerover', () => drawRow(true));
      hit.on('pointerout', () => drawRow(false));
      hit.on('pointerup', () => {
        gameAudio.playSfx(scene, 'SFX_ONCLICK', 0.4);
        onSelectStage(stage.id);
      });
    }
    container.add([rowBg, hit]);

    const portX = rowX - rowW / 2 + 46;
    const portFrame = scene.add.rectangle(portX, cy, 72, 46, 0x0b0d11, 1).setStrokeStyle(1, rowBorder);
    container.add(portFrame);

    const iconKey = stage.iconKey ?? `icon_stg_${stage.campaignIcon}`;
    const attachPortrait = () => {
      if (!container.active || !scene.textures.exists(iconKey)) return;
      const iconImg = scene.add.image(portX, cy, iconKey).setDisplaySize(68, 42);
      if (!unlocked) iconImg.setTint(0x4a4642);
      container.add(iconImg);
    };
    if (scene.textures.exists(iconKey)) attachPortrait();
    else if (SWF_STAGE_PORTRAITS[iconKey]) ensureImageTexture(scene, iconKey, SWF_STAGE_PORTRAITS[iconKey], attachPortrait);

    const textLeft = portX + 48;
    const stText = getStageText(stage);
    const nameTxt = scene.add.text(textLeft, cy - 16, `${stage.code}: ${stText.name}`, {
      fontFamily: UI_FONT,
      fontSize: '13px',
      fontStyle: 'bold',
      color: unlocked ? UI_THEME.goldText : UI_THEME.textMuted,
      stroke: '#0a0c0f',
      strokeThickness: 2.5,
    });
    fitTextToWidth(nameTxt, rowW - 250);

    const totalEnemies = stage.enemies.reduce((s, e) => s + e.quantity, 0);
    const stageGold = cleared ? GRINDING_GOLD_REWARD : stage.goldReward;
    const subTxt = scene.add.text(
      textLeft,
      cy + 5,
      unlocked ? t('camp.enemiesGold', { count: totalEnemies, gold: stageGold }) : t('camp.locked'),
      { fontFamily: UI_FONT, fontSize: '11px', color: unlocked ? UI_THEME.textPrimary : UI_THEME.textDim },
    );

    const rightEdge = rowX + rowW / 2 - 16;
    const statusBadge = scene.add
      .text(
        unlocked && onFightStage ? rightEdge - 108 : rightEdge - (unlocked ? 0 : 22),
        cy,
        cleared ? t('camp.cleared') : unlocked ? t('camp.ready') : t('camp.lockedBadge'),
        {
          fontFamily: UI_FONT,
          fontSize: '11px',
          fontStyle: 'bold',
          color: cleared ? '#7cf28c' : unlocked ? '#ffbe6b' : UI_THEME.textDim,
        },
      )
      .setOrigin(1, 0.5);

    container.add([nameTxt, subTxt, statusBadge]);
    if (!unlocked) {
      container.add(drawLockIcon(scene, rightEdge - 8, cy, 0x8d8270, 0.95));
    }
    if (unlocked && onFightStage) {
      const fightRowBtn = createMedievalButton(
        scene,
        rightEdge - 46,
        cy,
        90,
        34,
        t('camp.fight'),
        () => onFightStage(stage.id),
        { variant: 'success', fontSize: '11px' },
      );
      container.add(fightRowBtn.container);
    }
  });

  if (maxOffset > 0) {
    const sbX = 754;
    const trackTop = 166;
    const trackH = 228;
    const thumbH = Math.max(36, Math.round((ROWS_PER_PAGE / stages.length) * trackH));
    const travel = Math.max(1, trackH - thumbH);
    const ratio = safeOffset / maxOffset;

    const upBtn = createMedievalButton(scene, sbX, 144, 28, 24, '▲', () => onScroll(Math.max(0, safeOffset - 1)), {
      variant: 'secondary', fontSize: '10px', disabled: safeOffset <= 0,
    });
    const downBtn = createMedievalButton(scene, sbX, 414, 28, 24, '▼', () => onScroll(Math.min(maxOffset, safeOffset + 1)), {
      variant: 'secondary', fontSize: '10px', disabled: safeOffset >= maxOffset,
    });

    const track = scene.add
      .rectangle(sbX, trackTop + trackH / 2, 12, trackH, 0x0e1015, 0.95)
      .setStrokeStyle(1, UI_THEME.borderSlate, 1)
      .setInteractive({ useHandCursor: true });

    const thumbY = trackTop + thumbH / 2 + ratio * travel;
    const thumb = scene.add
      .rectangle(sbX, thumbY, 10, thumbH, UI_THEME.borderGold, 1)
      .setStrokeStyle(1, UI_THEME.borderGoldBright, 0.95)
      .setInteractive({ useHandCursor: true });

    track.on('pointerup', (p: Phaser.Input.Pointer) => {
      const clamped = Math.max(0, Math.min(1, (p.worldY - (trackTop + thumbH / 2)) / travel));
      const next = Math.round(clamped * maxOffset);
      if (next !== safeOffset) onScroll(next);
    });

    thumb.on('pointerdown', (p: Phaser.Input.Pointer) => {
      let curOffset = safeOffset;
      const grabDelta = p.worldY - thumb.y;
      const onMove = (mp: Phaser.Input.Pointer) => {
        if (!mp.isDown) { onUp(); return; }
        const clamped = Math.max(0, Math.min(1, (mp.worldY - grabDelta - (trackTop + thumbH / 2)) / travel));
        const next = Math.round(clamped * maxOffset);
        if (next !== curOffset) { curOffset = next; onScroll(next); }
      };
      const onUp = () => {
        scene.input.off('pointermove', onMove);
        scene.input.off('pointerup', onUp);
      };
      scene.input.on('pointermove', onMove);
      scene.input.on('pointerup', onUp);
      scene.events.once('shutdown', onUp);
    });

    const onWheel = (_p: Phaser.Input.Pointer, _objs: unknown, _dx: number, dy: number) => {
      if (dy === 0) return;
      const next = Math.max(0, Math.min(maxOffset, safeOffset + (dy > 0 ? 1 : -1)));
      if (next !== safeOffset) onScroll(next);
    };
    scene.input.on('wheel', onWheel);
    container.once('destroy', () => scene.input.off('wheel', onWheel));

    container.add([upBtn.container, track, thumb, downBtn.container]);
  }
}
