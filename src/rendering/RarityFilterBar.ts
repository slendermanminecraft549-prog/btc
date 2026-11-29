import Phaser from 'phaser';
import { t } from '../i18n';
import {
  RARITY_FILTER_OPTIONS,
  type RarityFilter,
} from '../simulation/economy/ItemFilterHelper';
import { createMedievalButton } from './MedievalUi';

const RARITY_BTN_STYLE: Record<RarityFilter, { bg: number; hover: number }> = {
  all: { bg: 0x3b2d22, hover: 0x544132 },
  common: { bg: 0x383838, hover: 0x525252 },
  uncommon: { bg: 0x24462a, hover: 0x32633b },
  rare: { bg: 0x203b5c, hover: 0x2c5280 },
  legendary: { bg: 0x5c3c16, hover: 0x825520 },
};

export interface RarityFilterBarOptions {
  x: number;
  y: number;
  width: number;
  activeRarity: RarityFilter;
  searchQuery: string;
  onSelectRarity: (rarity: RarityFilter) => void;
  onChangeSearch: (query: string) => void;
}

export function renderRarityFilterBar(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  opts: RarityFilterBarOptions,
): void {
  const count = RARITY_FILTER_OPTIONS.length + 1; // 5 rarity + 1 search
  const gap = 4;
  const btnW = Math.floor((opts.width - gap * (count - 1)) / count);
  const startX = opts.x - opts.width / 2 + btnW / 2;

  RARITY_FILTER_OPTIONS.forEach((rar, idx) => {
    const bx = startX + idx * (btnW + gap);
    const st = RARITY_BTN_STYLE[rar];
    const btn = createMedievalButton(
      scene,
      bx,
      opts.y,
      btnW,
      22,
      t(`rarity.${rar}`),
      () => opts.onSelectRarity(rar),
      { fontSize: '9.5px', bg: st.bg, hover: st.hover },
    );
    btn.setActive(opts.activeRarity === rar);
    container.add(btn.container);
  });

  const hasSearch = opts.searchQuery.trim().length > 0;
  const sx = startX + RARITY_FILTER_OPTIONS.length * (btnW + gap);
  const searchBtn = createMedievalButton(
    scene,
    sx,
    opts.y,
    btnW,
    22,
    hasSearch ? t('filter.searchClear') : t('filter.searchBtn'),
    () => {
      if (hasSearch) {
        opts.onChangeSearch('');
        return;
      }
      if (typeof window !== 'undefined' && typeof window.prompt === 'function') {
        const next = window.prompt(t('filter.searchPrompt'), opts.searchQuery);
        if (next !== null) opts.onChangeSearch(next.trim());
      }
    },
    {
      fontSize: '9.5px',
      bg: hasSearch ? 0x6b2c25 : 0x2e241d,
      hover: hasSearch ? 0x8f3a31 : 0x45362b,
    },
  );
  container.add(searchBtn.container);
}
