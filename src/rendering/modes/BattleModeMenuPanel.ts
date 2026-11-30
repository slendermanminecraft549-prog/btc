import Phaser from 'phaser';
import { t } from '../../i18n';
import type { ArenaPanelId } from '../../shared/types';
import { createMedievalButton, drawPanel } from '../MedievalUi';
import { UI_FONT } from '../SwfAssetCatalog';
import { fitTextToWidth, UI_THEME } from '../UiTheme';

interface ModeCardDef {
  id: ArenaPanelId | 'string';
  titleKey: string;
  descKey: string;
  bg: number;
  border: number;
}

const MODE_CARDS: readonly ModeCardDef[] = [
  { id: 'classic500', titleKey: 'arena.modeClassic500', descKey: 'arena.modeClassic500Desc', bg: 0x1d2533, border: 0x6f8ec2 },
  { id: 'classic1000', titleKey: 'arena.modeClassic1000', descKey: 'arena.modeClassic1000Desc', bg: 0x2b2119, border: 0xc99c4d },
  { id: 'tournament', titleKey: 'arena.modeTournament', descKey: 'arena.modeTournamentDesc', bg: 0x2e1f19, border: 0xd98743 },
  { id: 'tower', titleKey: 'arena.modeTower', descKey: 'arena.modeTowerDesc', bg: 0x2d1a26, border: 0xd46a8c },
  { id: 'coop_survival', titleKey: 'arena.modeCoop', descKey: 'arena.modeCoopDesc', bg: 0x192b21, border: 0x56a875 },
  { id: 'string', titleKey: 'arena.modeString', descKey: 'arena.modeStringDesc', bg: 0x241d2e, border: 0x9979c7 },
];

export function renderBattleModeMenuPanel(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  callbacks: {
    onSelectPanel: (panel: ArenaPanelId) => void;
    onOpenString: () => void;
  },
): void {
  const cx = 267;
  container.add(drawPanel(scene, cx, 330, 504, 496, {
    fill: UI_THEME.bgPanel,
    border: UI_THEME.borderSlate,
    radius: 10,
  }));
  container.add(
    scene.add.text(cx, 108, t('arena.hubTitle'), {
      fontFamily: UI_FONT,
      fontSize: '15px',
      fontStyle: 'bold',
      color: UI_THEME.goldText,
    }).setOrigin(0.5),
  );
  container.add(
    scene.add.text(cx, 130, t('arena.hubSub'), {
      fontFamily: UI_FONT,
      fontSize: '10.5px',
      color: UI_THEME.textMuted,
    }).setOrigin(0.5),
  );

  MODE_CARDS.forEach((card, idx) => {
    const cy = 180 + idx * 65;
    const panel = drawPanel(scene, cx, cy, 464, 58, {
      fill: card.bg,
      border: card.border,
      radius: 8,
    });
    const title = scene.add.text(cx - 216, cy - 15, t(card.titleKey), {
      fontFamily: UI_FONT,
      fontSize: '12.5px',
      fontStyle: 'bold',
      color: UI_THEME.goldText,
    });
    fitTextToWidth(title, 336);

    const desc = scene.add.text(cx - 216, cy + 3, t(card.descKey), {
      fontFamily: UI_FONT,
      fontSize: '10px',
      color: UI_THEME.textPrimary,
      wordWrap: { width: 336 },
      maxLines: 2,
    });
    const trigger = () => {
      if (card.id === 'string') callbacks.onOpenString();
      else callbacks.onSelectPanel(card.id);
    };
    const enterBtn = createMedievalButton(scene, cx + 178, cy, 72, 34, '▶', trigger, {
      variant: 'primary',
      fontSize: '13px',
    });

    const hit = scene.add.rectangle(cx - 40, cy, 380, 56, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerup', trigger);
    container.add([panel, hit, title, desc, enterBtn.container]);
  });
}
