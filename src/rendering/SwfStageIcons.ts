import Phaser from 'phaser';
import campaignPortraitsJson from '../data/campaignPortraits.json';
import { getDamageTypeName, t } from '../i18n';
import { ALL_DAMAGE_TYPES, type ComputedUnitStats, type DamageType } from '../shared/types';

export const SWF_ELEMENT_ICONS: Record<DamageType, string> = {
  slash: 'assets/bitmaps/bmp_2873.png',
  blunt: 'assets/bitmaps/bmp_2875.png',
  pierce: 'assets/bitmaps/bmp_2877.png',
  explosion: 'assets/bitmaps/bmp_2879.png',
  fire: 'assets/bitmaps/bmp_2881.png',
  ice: 'assets/bitmaps/bmp_2883.png',
  poison: 'assets/bitmaps/bmp_2885.png',
  holy: 'assets/bitmaps/bmp_2887.png',
  dark: 'assets/bitmaps/bmp_2889.png',
  thunder: 'assets/bitmaps/bmp_2891.png',
};

export function elementIconKey(dt: DamageType): string {
  return `elem_icon_${dt}`;
}

export const SWF_UI_BITMAPS: Record<string, string> = {
  ui_emblem_logo: 'assets/bitmaps/bmp_3737.png',
  ui_booster_hero: 'assets/bitmaps/bmp_3730.jpg',
  ui_booster_duel: 'assets/bitmaps/bmp_3772.jpg',
  ui_booster_royal: 'assets/bitmaps/bmp_3666.jpg',
};

export const SWF_UI_SVGS: Record<string, string> = {
  ui_pack_0: 'assets/ui_vectors/ui_pack_0.svg',
  ui_pack_1: 'assets/ui_vectors/ui_pack_1.svg',
  ui_pack_2: 'assets/ui_vectors/ui_pack_2.svg',
};

// Authentic 55x55 hand-painted stage portraits (all 48 stages) extracted from Battle Cry Age of Myths.swf
export const SWF_STAGE_PORTRAITS: Record<string, string> = Object.fromEntries(
  Object.entries(campaignPortraitsJson as Record<string, string>).map(([id, path]) => [
    `icon_stg_${id}`,
    path,
  ]),
);

export function renderTenElementIconsTable(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  stats: ComputedUnitStats,
): void {
  ALL_DAMAGE_TYPES.forEach((dt, idx) => {
    const col = idx < 5 ? 0 : 1;
    const row = idx % 5;
    const ix = col === 0 ? 52 : 222;
    const ry = 296 + row * 21;
    const ik = elementIconKey(dt);
    if (scene.textures.exists(ik)) {
      container.add(scene.add.image(ix, ry, ik).setDisplaySize(15, 15));
    }
    const atk = stats.attacks[dt];
    const res = stats.resists[dt];
    const color = res < 0 ? '#ff8a80' : atk > 0 || res > 0 ? '#fff0b8' : '#b8aca0';
    const atkChar = t('stat.atkChar');
    const resChar = t('stat.resChar');
    const shortName = getDamageTypeName(dt, true).slice(0, 6).padEnd(6, ' ');
    const val = scene.add
      .text(
        ix + 14,
        ry,
        `${shortName} ${atkChar}:${String(atk).padStart(2, ' ')} ${resChar}:${String(res).padStart(3, ' ')}`,
        {
          fontFamily: 'monospace',
          fontSize: '11px',
          color,
        },
      )
      .setOrigin(0, 0.5);
    container.add(val);
  });
}
