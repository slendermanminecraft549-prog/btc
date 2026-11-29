import Phaser from 'phaser';
import { t } from '../../i18n';
import type { CampaignManager } from '../../simulation/economy/CampaignManager';
import { grantAllItems999, toggleUnlimitedGold } from '../../simulation/economy/CheatManager';
import { SaveManager } from '../../simulation/economy/SaveManager';
import { gameAudio } from '../AudioManager';
import { createMedievalButton, drawParchmentPanel } from '../MedievalUi';
import { UI_FONT } from '../SwfAssetCatalog';
import { computePhysicalViewport } from '../ViewportManager';

export interface CheatModalOptions {
  inBattle?: boolean;
  depth?: number;
}

export function openCheatModal(
  scene: Phaser.Scene,
  opts: CheatModalOptions = {},
): Phaser.GameObjects.Container {
  const vp = computePhysicalViewport();
  const modal = scene.add.container(0, 0).setDepth(opts.depth ?? 940);
  const campaign = scene.registry.get('campaign') as CampaignManager | undefined;
  let dirty = false;

  const closeModal = () => {
    if (!modal.active) return;
    modal.destroy(true);
    if (dirty && !opts.inBattle) {
      scene.scene.restart();
    }
  };

  const backdrop = scene.add.rectangle(400, 300, vp.worldW + 40, vp.worldH + 40, 0x050406, 0.82).setInteractive();
  const panel = drawParchmentPanel(scene, 400, 300, 500, 344, 0x1a1310, 0xd4a44a, 0.98);
  const title = scene.add
    .text(400, 160, t('cheat.title'), {
      fontFamily: UI_FONT,
      fontSize: '19px',
      fontStyle: 'bold',
      color: '#ffe07d',
    })
    .setOrigin(0.5);
  const subtitle = scene.add
    .text(400, 184, t('cheat.subtitle'), {
      fontFamily: UI_FONT,
      fontSize: '11px',
      color: '#cbb896',
    })
    .setOrigin(0.5);
  const closeX = createMedievalButton(scene, 622, 160, 32, 26, '✕', closeModal, {
    bg: 0x5c2621,
    hover: 0x82362f,
    fontSize: '12px',
  });
  modal.add([backdrop, panel, title, subtitle, closeX.container]);

  const statusText = scene.add
    .text(400, 396, '', {
      fontFamily: UI_FONT,
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#8ff0a4',
    })
    .setOrigin(0.5);

  const itemsBox = drawParchmentPanel(scene, 400, 248, 452, 78, 0x130e0c, 0x8a6d3b, 0.95);
  const itemsHdr = scene.add.text(192, 228, t('cheat.itemsTitle'), {
    fontFamily: UI_FONT,
    fontSize: '12px',
    fontStyle: 'bold',
    color: '#ffe082',
  });
  const itemsDesc = scene.add.text(192, 248, t('cheat.itemsDesc'), {
    fontFamily: UI_FONT,
    fontSize: '10px',
    color: '#d9cbb3',
    wordWrap: { width: 280 },
  });
  const itemsBtn = createMedievalButton(
    scene,
    548,
    248,
    132,
    36,
    t('cheat.itemsBtn'),
    () => {
      if (!campaign) return;
      campaign.mutate((save) => {
        grantAllItems999(save);
      });
      SaveManager.save(campaign);
      dirty = true;
      gameAudio.playSfx(scene, 'SFX_ONCLICK', 0.5);
      statusText.setText(t('cheat.itemsDone')).setColor('#8ff0a4');
    },
    { bg: 0x2e6b34, hover: 0x3f8f47, fontSize: '11px' },
  );
  modal.add([itemsBox, itemsHdr, itemsDesc, itemsBtn.container]);

  const goldBox = drawParchmentPanel(scene, 400, 338, 452, 78, 0x130e0c, 0x8a6d3b, 0.95);
  const goldHdr = scene.add.text(192, 318, t('cheat.goldTitle'), {
    fontFamily: UI_FONT,
    fontSize: '12px',
    fontStyle: 'bold',
    color: '#ffe082',
  });
  const goldDesc = scene.add.text(192, 338, t('cheat.goldDesc'), {
    fontFamily: UI_FONT,
    fontSize: '10px',
    color: '#d9cbb3',
    wordWrap: { width: 280 },
  });
  const isGoldOn = () => Boolean(campaign?.getSave().cheatUnlimitedGold);
  const goldBtn = createMedievalButton(
    scene,
    548,
    338,
    132,
    36,
    isGoldOn() ? t('cheat.goldOn') : t('cheat.goldOff'),
    () => {
      if (!campaign) return;
      const enabled = campaign.mutate((save) => toggleUnlimitedGold(save));
      SaveManager.save(campaign);
      dirty = true;
      goldBtn.setText(enabled ? t('cheat.goldOn') : t('cheat.goldOff'));
      goldBtn.setActive(enabled);
      gameAudio.playSfx(scene, 'SFX_ONCLICK', 0.5);
      statusText
        .setText(enabled ? t('cheat.goldEnabled') : t('cheat.goldDisabled'))
        .setColor(enabled ? '#ffe07d' : '#f2b8b5');
    },
    { bg: 0x5c4418, hover: 0x7d5d22, fontSize: '11px' },
  );
  goldBtn.setActive(isGoldOn());
  modal.add([goldBox, goldHdr, goldDesc, goldBtn.container, statusText]);

  const closeBtn = createMedievalButton(scene, 400, 434, 140, 34, t('common.close'), closeModal, {
    variant: 'secondary',
    fontSize: '12px',
  });
  modal.add(closeBtn.container);

  const onEsc = () => closeModal();
  scene.input.keyboard?.on('keydown-ESC', onEsc);
  modal.once('destroy', () => scene.input.keyboard?.off('keydown-ESC', onEsc));

  return modal;
}
