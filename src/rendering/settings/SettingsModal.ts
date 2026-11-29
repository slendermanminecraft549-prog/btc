import Phaser from 'phaser';
import { t } from '../../i18n';
import {
  cycleLanguage,
  cycleScreenScale,
  getSettings,
  resetSettings,
  setQuality,
  toggleMusic,
  toggleSound,
  updateSettings,
  type GraphicsQuality,
} from '../../shared/settings';
import type { CampaignManager } from '../../simulation/economy/CampaignManager';
import { SaveManager } from '../../simulation/economy/SaveManager';
import { gameAudio } from '../AudioManager';
import { createMedievalButton, drawParchmentPanel } from '../MedievalUi';
import { UI_FONT } from '../SwfAssetCatalog';
import {
  computePhysicalViewport,
  isBrowserFullscreen,
  toggleBrowserFullscreen,
} from '../ViewportManager';
import { openCheatModal } from './CheatModal';
import {
  openCodexModal,
  openCreditsModal,
  openDeleteConfirmModal,
} from './SettingsSubModals';
import { createArrowSelector, createVolumeSlider } from './SettingsWidgets';

export interface SettingsModalOptions {
  inBattle?: boolean;
  onClose?: () => void;
  onLanguageChanged?: () => void;
}

export function reopenSettingsAfterRestart(
  scene: Phaser.Scene,
  opts: SettingsModalOptions = {},
): void {
  scene.events.once(Phaser.Scenes.Events.CREATE, () => {
    openSettingsModal(scene, opts);
  });
  scene.scene.restart();
}

export function openSettingsModal(
  scene: Phaser.Scene,
  opts: SettingsModalOptions = {},
): Phaser.GameObjects.Container {
  const vp = computePhysicalViewport();
  const s = getSettings();
  const modal = scene.add.container(0, 0).setDepth(880);

  const closeModal = () => {
    if (!modal.active) return;
    modal.destroy(true);
    opts.onClose?.();
  };

  const rebuildSelf = () => {
    modal.destroy(true);
    openSettingsModal(scene, opts);
  };

  const backdrop = scene.add.rectangle(400, 300, vp.worldW + 40, vp.worldH + 40, 0x070506, 0.78).setInteractive();
  const panel = drawParchmentPanel(scene, 400, 300, 660, 488, 0x1c1411, 0xb0884a, 0.97);
  const title = scene.add
    .text(400, 88, t('settings.title'), { fontFamily: UI_FONT, fontSize: '21px', fontStyle: 'bold', color: '#ffe07d' })
    .setOrigin(0.5);
  let cheatModal: Phaser.GameObjects.Container | null = null;
  const openHiddenCheat = () => {
    if (cheatModal?.active) return;
    cheatModal = openCheatModal(scene, { inBattle: opts.inBattle, depth: 940 });
  };
  let titleClicks = 0;
  let lastClickAt = 0;
  title.setInteractive().on('pointerup', () => {
    const now = scene.time.now;
    titleClicks = now - lastClickAt < 1200 ? titleClicks + 1 : 1;
    lastClickAt = now;
    if (titleClicks >= 5) {
      titleClicks = 0;
      openHiddenCheat();
    }
  });
  const closeX = createMedievalButton(scene, 684, 88, 34, 28, '✕', closeModal, { bg: 0x5c2621, hover: 0x82362f, fontSize: '13px' });
  modal.add([backdrop, panel, title, closeX.container]);

  const audioBox = drawParchmentPanel(scene, 245, 198, 282, 146, 0x150f0c, 0x8a6d3b, 0.95);
  const audioHdr = scene.add.text(245, 140, t('settings.audioSection'), { fontFamily: UI_FONT, fontSize: '11px', fontStyle: 'bold', color: '#ffe082' }).setOrigin(0.5);
  const sfxSlider = createVolumeSlider(scene, {
    x: 245, y: 184, width: 256, label: t('settings.sfxLabel'), value: s.soundVolume, enabled: s.soundOn,
    onChange: (v) => updateSettings({ soundVolume: v }), onToggle: () => toggleSound(), onRelease: () => gameAudio.playSfx(scene, 'SFX_ONCLICK', 0.5),
  });
  const musicSlider = createVolumeSlider(scene, {
    x: 245, y: 238, width: 256, label: t('settings.musicLabel'), value: s.musicVolume, enabled: s.musicOn,
    onChange: (v) => updateSettings({ musicVolume: v }), onToggle: () => toggleMusic(),
  });
  modal.add([audioBox, audioHdr, sfxSlider, musicSlider]);

  const qualBox = drawParchmentPanel(scene, 555, 198, 282, 146, 0x150f0c, 0x8a6d3b, 0.95);
  const qualHdr = scene.add.text(555, 140, t('settings.qualityLabel'), { fontFamily: UI_FONT, fontSize: '11px', fontStyle: 'bold', color: '#ffe082' }).setOrigin(0.5);
  modal.add([qualBox, qualHdr]);

  const quals: ReadonlyArray<{ id: GraphicsQuality; label: string }> = [
    { id: 'low', label: t('settings.qualLow') },
    { id: 'med', label: t('settings.qualMed') },
    { id: 'high', label: t('settings.qualHigh') },
  ];
  quals.forEach((q, idx) => {
    const qBtn = createMedievalButton(scene, 467 + idx * 88, 180, 80, 30, q.label, () => { setQuality(q.id); rebuildSelf(); }, { fontSize: '11px' });
    qBtn.setActive(s.quality === q.id);
    modal.add(qBtn.container);
  });

  const dmgLbl = scene.add.text(428, 234, t('settings.dmgNumLabel'), { fontFamily: UI_FONT, fontSize: '10.5px', color: '#e6d7be' }).setOrigin(0, 0.5);
  const dmgBtn = createMedievalButton(
    scene, 654, 234, 58, 24, s.showDamageNumbers ? t('common.on') : t('common.off'),
    () => { updateSettings({ showDamageNumbers: !s.showDamageNumbers }); rebuildSelf(); },
    { bg: s.showDamageNumbers ? 0x2e6b34 : 0x5c2622, hover: s.showDamageNumbers ? 0x3f8f47 : 0x7d3530, fontSize: '10px' },
  );
  modal.add([dmgLbl, dmgBtn.container]);

  const langBox = drawParchmentPanel(scene, 245, 344, 282, 114, 0x150f0c, 0x8a6d3b, 0.95);
  const langHdr = scene.add.text(245, 304, t('settings.langLabel'), { fontFamily: UI_FONT, fontSize: '11px', fontStyle: 'bold', color: '#ffe082' }).setOrigin(0.5);
  const handleLangCycle = (dir: 1 | -1) => {
    cycleLanguage(dir);
    if (opts.onLanguageChanged) {
      opts.onLanguageChanged();
      if (modal.active) rebuildSelf();
    } else rebuildSelf();
  };
  const langSel = createArrowSelector(scene, {
    x: 245, y: 340, width: 248, valueText: t('settings.langValue'),
    onPrev: () => handleLangCycle(-1), onNext: () => handleLangCycle(1),
  });
  const resetPrefsBtn = createMedievalButton(
    scene, 245, 380, 136, 24, t('settings.resetDefaultsBtn'),
    () => {
      resetSettings();
      if (opts.onLanguageChanged) {
        opts.onLanguageChanged();
        if (modal.active) rebuildSelf();
      } else rebuildSelf();
    },
    { bg: 0x3a2d22, hover: 0x544030, fontSize: '10px' },
  );
  modal.add([langBox, langHdr, langSel, resetPrefsBtn.container]);

  const dispBox = drawParchmentPanel(scene, 555, 344, 282, 114, 0x150f0c, 0x8a6d3b, 0.95);
  const dispHdr = scene.add.text(555, 304, t('settings.zoomLabel'), { fontFamily: UI_FONT, fontSize: '11px', fontStyle: 'bold', color: '#ffe082' }).setOrigin(0.5);
  const zoomSel = createArrowSelector(scene, {
    x: 555, y: 340, width: 248, valueText: t(`settings.scale.${s.screenScale}`),
    onPrev: () => { cycleScreenScale(-1); rebuildSelf(); }, onNext: () => { cycleScreenScale(1); rebuildSelf(); },
  });
  const fullBtn = createMedievalButton(
    scene, 555, 380, 196, 24,
    isBrowserFullscreen() ? t('settings.fullscreenExitBtn') : t('settings.fullscreenBtn'),
    () => {
      toggleBrowserFullscreen();
      scene.time.delayedCall(120, () => {
        if (modal.active && fullBtn.label.active) {
          fullBtn.label.setText(isBrowserFullscreen() ? t('settings.fullscreenExitBtn') : t('settings.fullscreenBtn'));
        }
      });
    },
    { bg: 0x2b3e52, hover: 0x3b5670, fontSize: '10px' },
  );
  modal.add([dispBox, dispHdr, zoomSel, fullBtn.container]);

  const codexBtn = createMedievalButton(scene, 172, 438, 126, 34, t('settings.codexBtn'), () => openCodexModal(scene, 920), { fontSize: '10px' });
  const creditsBtn = createMedievalButton(scene, 310, 438, 126, 34, t('settings.creditsBtn'), () => openCreditsModal(scene, 920), { fontSize: '10px' });
  const isTitle = scene.scene.key === 'TitleScene';
  const backTitleBtn = createMedievalButton(
    scene, 458, 438, 144, 34, t('settings.backTitleBtn'),
    () => { closeModal(); if (!isTitle) scene.scene.start('TitleScene'); },
    { bg: 0x453520, hover: 0x634b2e, fontSize: '10px', disabled: isTitle },
  );
  const delBtn = createMedievalButton(
    scene, 616, 438, 144, 34, t('settings.deleteDataBtn'),
    () => openDeleteConfirmModal(scene, () => {
      const camp = scene.registry.get('campaign') as CampaignManager | undefined;
      camp?.reset();
      SaveManager.clear();
      closeModal();
      scene.scene.start('TitleScene');
    }),
    { bg: 0x66221e, hover: 0x8c2f2a, fontSize: '10px', disabled: Boolean(opts.inBattle) },
  );
  const okBtn = createMedievalButton(scene, 400, 496, 150, 34, t('common.close'), closeModal, { bg: 0x2e6b34, hover: 0x3f8f47, fontSize: '12px' });

  modal.add([codexBtn.container, creditsBtn.container, backTitleBtn.container, delBtn.container, okBtn.container]);

  const onEsc = () => {
    if (cheatModal?.active) return;
    closeModal();
  };
  const onF9 = () => openHiddenCheat();
  scene.input.keyboard?.on('keydown-ESC', onEsc);
  scene.input.keyboard?.on('keydown-F9', onF9);
  modal.once('destroy', () => {
    scene.input.keyboard?.off('keydown-ESC', onEsc);
    scene.input.keyboard?.off('keydown-F9', onF9);
  });

  return modal;
}
