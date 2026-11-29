import Phaser from 'phaser';
import {
  FLAG_COLOR_PALETTE,
  flagPartSvgUrl,
  flagPartTextureKey,
  getFlagPartsByLayer,
} from '../data/flags.data';
import { t } from '../i18n';
import type { CampaignSaveV2, FlagLayer, FlagPartDef, PlayerFlagConfig } from '../shared/types';
import { isFlagPartUnlocked } from '../simulation/economy/FlagManager';
import { ensureSvgTexture } from './DynamicSvgLoader';
import { createMedievalButton, drawPanel, drawParchmentPanel } from './MedievalUi';
import { UI_FONT } from './SwfAssetCatalog';
import { UI_THEME } from './UiTheme';
import { drawLockIcon } from './VectorIcons';

const TILES_PER_PAGE = 16;

export function formatFlagUnlockReason(part: FlagPartDef): string {
  if (part.unlockKind === 'starter') return t('flag.unlockStarter');
  if (part.unlockKind === 'campaign') return t('flag.unlockCampaign', { req: part.unlockReq });
  if (part.unlockKind === 'survival') return t('flag.unlockSurvival', { req: part.unlockReq });
  return t('flag.unlockCollection', { req: part.unlockReq });
}

export function renderLayerColorSwatches(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  params: {
    activeLayer: FlagLayer;
    draft: PlayerFlagConfig;
    onSelectColor: (hex: string | null) => void;
  },
): void {
  const { activeLayer, draft, onSelectColor } = params;
  const currentHex =
    activeLayer === 'fond' ? draft.fondTint : activeLayer === 'symbole2' ? draft.symbole2Tint : draft.symbole1Tint;

  const hdr = scene.add
    .text(158, 370, t('flag.colorsTitle'), {
      fontFamily: UI_FONT,
      fontSize: '10.5px',
      fontStyle: 'bold',
      color: '#ffe082',
    })
    .setOrigin(0.5);
  container.add(hdr);

  FLAG_COLOR_PALETTE.forEach((sw, idx) => {
    const col = idx % 6;
    const row = Math.floor(idx / 6);
    const sx = 63 + col * 38;
    const sy = 402 + row * 38;
    const isSel = currentHex === sw.hex;

    const tile = scene.add.rectangle(sx, sy, 30, 30, sw.hex ? parseInt(sw.hex.slice(1), 16) : 0x3b332b, 1);
    tile.setStrokeStyle(isSel ? 3 : 1.5, isSel ? 0xffe478 : 0x9c8256, 1);
    tile.setInteractive({ useHandCursor: true });
    tile.on('pointerup', () => onSelectColor(sw.hex));
    container.add(tile);

    if (!sw.hex) {
      const defLbl = scene.add
        .text(sx, sy, 'SWF', { fontFamily: 'monospace', fontSize: '8px', fontStyle: 'bold', color: '#f5e6c8' })
        .setOrigin(0.5);
      container.add(defLbl);
    }
  });
}

export function renderFlagPickerGrid(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  params: {
    save: CampaignSaveV2;
    activeLayer: FlagLayer;
    draft: PlayerFlagConfig;
    page: number;
    tipText: string;
    onSelectLayer: (layer: FlagLayer) => void;
    onPage: (nextPage: number) => void;
    onSelectPart: (part: FlagPartDef | null) => void;
    onHoverLocked: (part: FlagPartDef) => void;
  },
): Phaser.GameObjects.Text {
  const { save, activeLayer, draft, page, tipText, onSelectLayer, onPage, onSelectPart, onHoverLocked } = params;
  const panel = drawPanel(scene, 544, 326, 472, 512, {
    fill: UI_THEME.bgPanel,
    border: UI_THEME.borderSlate,
    radius: 10,
  });
  container.add(panel);

  const layers: Array<{ id: FlagLayer; key: string; count: number }> = [
    { id: 'fond', key: 'flag.tabFond', count: 22 },
    { id: 'symbole2', key: 'flag.tabSym2', count: 22 },
    { id: 'symbole1', key: 'flag.tabSym1', count: 37 },
  ];

  layers.forEach((tab, idx) => {
    const btn = createMedievalButton(
      scene,
      390 + idx * 154,
      104,
      146,
      30,
      t(tab.key, { count: tab.count }),
      () => onSelectLayer(tab.id),
      { variant: 'tab', fontSize: '11px' },
    );
    btn.setActive(activeLayer === tab.id);
    container.add(btn.container);
  });

  const layerParts = getFlagPartsByLayer(activeLayer);
  const entries: Array<FlagPartDef | null> = activeLayer === 'fond' ? layerParts : [null, ...layerParts];
  const totalPages = Math.max(1, Math.ceil(entries.length / TILES_PER_PAGE));
  const safePage = Math.max(0, Math.min(page, totalPages - 1));
  const pageItems = entries.slice(safePage * TILES_PER_PAGE, (safePage + 1) * TILES_PER_PAGE);

  const selectedId =
    activeLayer === 'fond' ? draft.fondId : activeLayer === 'symbole2' ? draft.symbole2Id : draft.symbole1Id;

  const unlockedCount = save.unlockedFlagIds?.length ?? 28;
  const hdrTxt = scene.add.text(320, 141, t('flag.unlockedCount', { owned: unlockedCount, total: 81 }), {
    fontFamily: UI_FONT,
    fontSize: '11px',
    fontStyle: 'bold',
    color: '#9cf0a8',
  });
  const prevBtn = createMedievalButton(scene, 634, 147, 34, 24, '◀', () => onPage(safePage - 1), {
    fontSize: '11px',
    disabled: safePage <= 0,
  });
  const pageTxt = scene.add
    .text(694, 147, t('coll.page', { page: safePage + 1, total: totalPages }), {
      fontFamily: UI_FONT,
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#ffe082',
    })
    .setOrigin(0.5);
  const nextBtn = createMedievalButton(scene, 754, 147, 34, 24, '▶', () => onPage(safePage + 1), {
    fontSize: '11px',
    disabled: safePage >= totalPages - 1,
  });
  container.add([hdrTxt, prevBtn.container, pageTxt, nextBtn.container]);

  pageItems.forEach((part, idx) => {
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    const tx = 378 + col * 110;
    const ty = 210 + row * 85;

    const unlocked = part ? isFlagPartUnlocked(save, part.id) : true;
    const isSel = part ? selectedId === part.id : selectedId === null;

    const tile = scene.add.container(tx, ty);
    const bg = scene.add.rectangle(0, 0, 94, 80, isSel ? 0x45351f : unlocked ? 0x261d18 : 0x241717, 0.96);
    bg.setStrokeStyle(isSel ? 3 : 1.5, isSel ? 0xffe478 : unlocked ? 0x8f7754 : 0x5c3333, 1);
    tile.add(bg);

    if (!part) {
      const noneTxt = scene.add
        .text(0, 0, `✕\n${t('flag.none')}`, {
          fontFamily: UI_FONT,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#d6c6b2',
          align: 'center',
        })
        .setOrigin(0.5);
      tile.add(noneTxt);
    } else {
      const tKey = flagPartTextureKey(part);
      const preview = scene.add.image(0, -4, '__DEFAULT').setVisible(false);
      const applyPreview = () => {
        if (!preview.active || !scene.textures.exists(tKey)) return;
        preview.setTexture(tKey).setDisplaySize(56, 56).setVisible(true);
        if (!unlocked) preview.setAlpha(0.35);
      };
      if (ensureSvgTexture(scene, tKey, flagPartSvgUrl(part), applyPreview, 1)) {
        applyPreview();
      }
      tile.add(preview);

      const numTxt = scene.add
        .text(-40, -34, `#${part.id + 1}`, { fontFamily: 'monospace', fontSize: '9px', color: '#baa892' })
        .setOrigin(0, 0);
      tile.add(numTxt);

      if (!unlocked) {
        const lockIcon = drawLockIcon(scene, 0, 14, 0xd8a898, 0.85);
        const lockBadge = scene.add
          .text(0, 28, t('common.locked'), {
            fontFamily: UI_FONT,
            fontSize: '8.5px',
            fontStyle: 'bold',
            color: '#ff9e96',
          })
          .setOrigin(0.5);
        tile.add([lockIcon, lockBadge]);
      }
    }

    tile.setSize(94, 80).setInteractive({ useHandCursor: true });
    tile.on('pointerup', () => {
      if (!part || unlocked) onSelectPart(part);
      else onHoverLocked(part);
    });
    tile.on('pointerover', () => {
      if (part && !unlocked) onHoverLocked(part);
    });
    container.add(tile);
  });

  const tipBar = drawParchmentPanel(scene, 544, 558, 452, 34, 0x16100c, 0x8a6d3b, 0.95);
  const tipLabel = scene.add
    .text(544, 558, tipText, { fontFamily: UI_FONT, fontSize: '11px', color: '#ffe082' })
    .setOrigin(0.5);
  container.add([tipBar, tipLabel]);
  return tipLabel;
}
