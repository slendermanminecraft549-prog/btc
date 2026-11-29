import Phaser from 'phaser';
import type { EquipmentDef, ItemRarity } from '../shared/types';

export type RarityFrameTier = ItemRarity | 'mythic';

const RARITY_FRAME_FILES: Record<RarityFrameTier, string> = {
  common: 'assets/ui_frames/PNG/Double/Border/panel-border-015.png',
  uncommon: 'assets/ui_frames/PNG/Double/Border/panel-border-014.png',
  rare: 'assets/ui_frames/PNG/Double/Border/panel-border-004.png',
  epic: 'assets/ui_frames/PNG/Double/Border/panel-border-003.png',
  legendary: 'assets/ui_frames/PNG/Double/Border/panel-border-005.png',
  mythic: 'assets/ui_frames/PNG/Double/Border/panel-border-006.png',
};

export function rarityFrameKey(tier: RarityFrameTier): string {
  return `rarity_frame_${tier}`;
}

export function resolveItemFrameTier(item?: EquipmentDef): RarityFrameTier {
  if (!item) return 'common';
  return item.isMythic ? 'mythic' : item.rarity;
}

export function preloadRarityFrames(scene: Phaser.Scene): void {
  (Object.keys(RARITY_FRAME_FILES) as RarityFrameTier[]).forEach((tier) => {
    const key = rarityFrameKey(tier);
    if (!scene.textures.exists(key)) {
      scene.load.image(key, RARITY_FRAME_FILES[tier]);
    }
  });
}
