import Phaser from 'phaser';
import { t } from '../i18n';
import type { CampaignSaveV2 } from '../shared/types';
import { gameAudio } from './AudioManager';
import { createMedievalButton } from './MedievalUi';
import { openSettingsModal, reopenSettingsAfterRestart } from './settings/SettingsModal';
import { UI_THEME, drawGoldBadge } from './UiTheme';
import { drawFullscreenIcon, drawSpeakerIcon, redrawSpeakerIcon } from './VectorIcons';
import { toggleBrowserFullscreen } from './ViewportManager';

export type TopNavTab = 'campaign' | 'army' | 'flag' | 'booster' | 'collection' | 'survival' | 'arena';

const NAV_TAB_DEFS: readonly {
  tab: TopNavTab;
  labelKey: string;
  sceneKey: string;
}[] = [
  { tab: 'army', labelKey: 'nav.army', sceneKey: 'ArmyFormationScene' },
  { tab: 'collection', labelKey: 'nav.collection', sceneKey: 'CollectionScene' },
  { tab: 'flag', labelKey: 'nav.flag', sceneKey: 'FlagScene' },
  { tab: 'booster', labelKey: 'nav.shop', sceneKey: 'BoosterShopScene' },
  { tab: 'campaign', labelKey: 'nav.campaign', sceneKey: 'CampaignScene' },
  { tab: 'arena', labelKey: 'nav.arena', sceneKey: 'BattleSelectionScene' },
];

function drawGearIcon(scene: Phaser.Scene, x: number, y: number, color = 0xe6d8be): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics({ x, y });
  g.lineStyle(1.8, color, 1);
  g.strokeCircle(0, 0, 4.2);
  g.fillStyle(color, 1);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    g.fillCircle(Math.cos(a) * 6, Math.sin(a) * 6, 1.5);
  }
  return g;
}

function createIconMiniBtn(
  scene: Phaser.Scene,
  x: number,
  y: number,
  tooltip: string,
  onClick: () => void,
  iconObj: Phaser.GameObjects.Graphics,
  parent?: Phaser.GameObjects.Container,
): void {
  const bg = scene.add.graphics();
  const drawBg = (hover: boolean) => {
    bg.clear();
    bg.fillStyle(hover ? UI_THEME.accentSecondaryHover : UI_THEME.accentSecondary, 1);
    bg.fillRoundedRect(-13, -14, 26, 28, 5);
    bg.lineStyle(1.2, hover ? UI_THEME.borderGold : UI_THEME.borderSlate, 1);
    bg.strokeRoundedRect(-13, -14, 26, 28, 5);
  };
  drawBg(false);

  const c = scene.add.container(x, y, [bg, iconObj]).setDepth(704);
  c.setSize(26, 28);
  c.setInteractive({ useHandCursor: true });

  let tip: Phaser.GameObjects.Container | null = null;
  const hideTip = () => { tip?.destroy(true); tip = null; };

  c.on('pointerover', () => {
    drawBg(true);
    gameAudio.playSfx(scene, 'SFX_ROLLOVER', 0.16);
    if (!tip) {
      const txt = scene.add.text(0, 0, tooltip, {
        fontFamily: 'Segoe UI, Arial, sans-serif', fontSize: '10px', fontStyle: 'bold', color: '#f7e6bf',
      }).setOrigin(0.5);
      const tw = Math.max(64, Math.ceil(txt.width + 14));
      const tx = Phaser.Math.Clamp(x, tw / 2 + 8, 792 - tw / 2);
      const tbg = scene.add.rectangle(0, 0, tw, 20, 0x0d1015, 0.96).setStrokeStyle(1, UI_THEME.borderGold);
      tip = scene.add.container(tx, y + 26, [tbg, txt]).setDepth(960);
    }
  });
  c.on('pointerout', () => { drawBg(false); c.setScale(1); hideTip(); });
  c.on('pointerdown', () => c.setScale(0.94));
  c.on('pointerup', () => {
    c.setScale(1);
    hideTip();
    gameAudio.playSfx(scene, 'SFX_ONCLICK', 0.4);
    onClick();
  });
  c.once('destroy', hideTip);
  parent?.add(c);
}

export function renderTopMenuBar(
  scene: Phaser.Scene,
  save: CampaignSaveV2,
  activeTab: TopNavTab,
  parentContainer?: Phaser.GameObjects.Container,
): void {
  const bar = scene.add.graphics().setDepth(700);
  bar.fillStyle(UI_THEME.bgHeader, 0.97);
  bar.fillRect(0, 0, 800, 56);
  bar.lineStyle(1.5, UI_THEME.borderGold, 0.75);
  bar.lineBetween(0, 56, 800, 56);
  bar.lineStyle(1, 0xffffff, 0.08);
  bar.lineBetween(0, 55, 800, 55);
  parentContainer?.add(bar);

  const menuBtn = createMedievalButton(
    scene,
    38,
    28,
    58,
    32,
    t('nav.menu'),
    () => scene.scene.start('TitleScene'),
    { variant: 'secondary', fontSize: '11px' },
  );
  menuBtn.container.setDepth(702);
  parentContainer?.add(menuBtn.container);

  NAV_TAB_DEFS.forEach((def, idx) => {
    const btn = createMedievalButton(
      scene,
      114 + idx * 87,
      28,
      83,
      34,
      t(def.labelKey),
      () => { if (activeTab !== def.tab) scene.scene.start(def.sceneKey); },
      { variant: 'tab', fontSize: '11px' },
    );
    btn.setActive(activeTab === def.tab || (activeTab === 'survival' && def.tab === 'arena'));
    btn.container.setDepth(702);
    parentContainer?.add(btn.container);
  });

  const goldBadge = drawGoldBadge(scene, 643, 28, save.gold, 92, 30, Boolean(save.cheatUnlimitedGold)).setDepth(702);
  parentContainer?.add(goldBadge);

  const gearIcon = drawGearIcon(scene, 0, 0);
  createIconMiniBtn(
    scene,
    708,
    28,
    t('nav.settings'),
    () => openSettingsModal(scene, {
      onLanguageChanged: () => reopenSettingsAfterRestart(scene, {
        onLanguageChanged: () => reopenSettingsAfterRestart(scene),
      }),
    }),
    gearIcon,
    parentContainer,
  );

  const muteIcon = drawSpeakerIcon(scene, 0, 0, gameAudio.isAnyAudioOn());
  createIconMiniBtn(
    scene,
    738,
    28,
    gameAudio.isAnyAudioOn() ? t('title.soundOn') : t('title.soundOff'),
    () => {
      const on = gameAudio.toggleMasterAudio(scene);
      redrawSpeakerIcon(muteIcon, on);
    },
    muteIcon,
    parentContainer,
  );

  const fullIcon = drawFullscreenIcon(scene, 0, 0);
  createIconMiniBtn(
    scene,
    768,
    28,
    t('title.fullscreen'),
    () => toggleBrowserFullscreen(),
    fullIcon,
    parentContainer,
  );
}
