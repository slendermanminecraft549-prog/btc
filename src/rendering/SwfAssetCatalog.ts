import { ALL_EQUIPMENT } from '../data/itemsExtra.data';
import type { ArtilleryVisual, BattlefieldTheme, EquipSlot } from '../shared/types';

export const UI_FONT = '"Segoe UI", Tahoma, Arial, sans-serif';

export const SWF_BACKGROUNDS: Record<string, string> = {
  bg_title: 'assets/bitmaps/bmp_3668.jpg',
  bg_flames: 'assets/bitmaps/bmp_4051.png',
  bg_stone_ui: 'assets/bitmaps/bmp_2012.jpg',
  bg_campaign: 'assets/bitmaps/bmp_3080.jpg',
  bg_booster: 'assets/bitmaps/bmp_3664.jpg',
  bg_valley: 'assets/bitmaps/bmp_3837.jpg',
  bg_woods: 'assets/bitmaps/bmp_3092.jpg',
  bg_cavern: 'assets/bitmaps/bmp_3067.jpg',
  bg_village: 'assets/bitmaps/bmp_3070.jpg',
  bg_swamp: 'assets/bitmaps/bmp_3096.jpg',
  bg_crypt: 'assets/bitmaps/bmp_3884.jpg',
  bg_snow: 'assets/bitmaps/bmp_3843.jpg',
  bg_bridge: 'assets/bitmaps/bmp_3089.jpg',
  bg_desert: 'assets/bitmaps/bmp_3073.jpg',
  bg_wasteland: 'assets/bitmaps/bmp_3881.jpg',
  bg_swf_4: 'assets/bitmaps/bmp_3086.jpg',
  bg_swf_8: 'assets/bitmaps/bmp_3077.jpg',
  bg_swf_10: 'assets/bitmaps/bmp_3875.jpg',
  bg_swf_12: 'assets/bitmaps/bmp_3840.jpg',
  bg_swf_14: 'assets/bitmaps/bmp_3862.jpg',
};

export const STAGE_THEME_BG_KEY: Record<BattlefieldTheme, string> = {
  valley: 'bg_valley', woods: 'bg_woods', cavern: 'bg_cavern', village: 'bg_village', swamp: 'bg_swamp',
  crypt: 'bg_crypt', snow: 'bg_snow', bridge: 'bg_bridge', desert: 'bg_desert', wasteland: 'bg_wasteland',
  meadow: 'bg_swf_4', deadwoods: 'bg_swf_8', highlands: 'bg_campaign',
  mountain: 'bg_swf_10', night_peak: 'bg_swf_12', frozen_ruins: 'bg_swf_14',
};

export const SWF_AUDIO_FILES: Record<string, string> = {
  MUSIC_INTERFACES: 'assets/audio/MUSIC_INTERFACES.mp3',
  MUSIC_UI_ARMY: 'assets/audio/MUSIC_UI_ARMY.mp3',
  MUSIC_INGAME_1: 'assets/audio/MUSIC_INGAME_1.mp3',
  MUSIC_INGAME_2: 'assets/audio/MUSIC_INGAME_2.mp3',
  MUSIC_INGAME_3: 'assets/audio/MUSIC_INGAME_3.mp3',
  MUSIC_INGAME_4: 'assets/audio/MUSIC_INGAME_4.mp3',
  STINGER_WIN: 'assets/audio/STINGER_WIN.mp3',
  STINGER_LOSE: 'assets/audio/STINGER_LOSE.mp3',
  SFX_ONCLICK: 'assets/audio/SFX_ONCLICK.mp3',
  SFX_ROLLOVER: 'assets/audio/SFX_ROLLOVER.mp3',
  SFX_EQUIPITEM: 'assets/audio/SFX_EQUIPITEM.mp3',
  SFX_CASH: 'assets/audio/SFX_CASH.mp3',
  SFX_LETTER: 'assets/audio/SFX_LETTER.mp3',
  SFX_BOW: 'assets/audio/SFX_BOW.mp3',
  SFX_BOWHIT: 'assets/audio/SFX_BOWHIT.mp3',
  SFX_PISTOL: 'assets/audio/SFX_PISTOL.mp3',
  SFX_MUSKET: 'assets/audio/SFX_MUSKET.mp3',
  SFX_CANNON: 'assets/audio/SFX_CANNON.mp3',
  SFX_CATAPULT: 'assets/audio/SFX_CATAPULT.mp3',
  SFX_BALLISTASHOOT: 'assets/audio/SFX_BALLISTASHOOT.mp3',
  SFX_BEHEMOTHATTACK: 'assets/audio/SFX_BEHEMOTHATTACK.mp3',
  SFX_BEHEMOTHMOVE: 'assets/audio/SFX_BEHEMOTHMOVE.mp3',
  SFX_STEAMCHARIOTATTACK: 'assets/audio/SFX_STEAMCHARIOTATTACK.mp3',
  SFX_GIANTFLAMER: 'assets/audio/SFX_GIANTFLAMER.mp3',
  SFX_WARMACHINEMOVE: 'assets/audio/SFX_WARMACHINEMOVE.mp3',
  SFX_HORSEWALK: 'assets/audio/SFX_HORSEWALK.mp3',
  SFX_ARMYWALK: 'assets/audio/SFX_ARMYWALK.mp3',
  SFX_MELEELOOP: 'assets/audio/SFX_MELEELOOP.mp3',
  SFX_PUNCH: 'assets/audio/SFX_PUNCH.mp3',
  SFX_PUNCH1: 'assets/audio/SFX_PUNCH1.mp3',
  SFX_IMPACT1: 'assets/audio/SFX_IMPACT1.mp3',
  SFX_IMPACT2: 'assets/audio/SFX_IMPACT2.mp3',
  SFX_IMPACT3: 'assets/audio/SFX_IMPACT3.mp3',
  SFX_IMPACT4: 'assets/audio/SFX_IMPACT4.mp3',
  SFX_SHIELDIMPACT: 'assets/audio/SFX_SHIELDIMPACT.mp3',
  SFX_SHIELDIMPACT1: 'assets/audio/SFX_SHIELDIMPACT1.mp3',
  SFX_KAMIKAZE_EXPLOSION: 'assets/audio/SFX_KAMIKAZE_EXPLOSION.mp3',
  SFX_SPELLPROJECTILE: 'assets/audio/SFX_SPELLPROJECTILE.mp3',
  SFX_FIREBLASTSTAFF: 'assets/audio/SFX_FIREBLASTSTAFF.mp3',
  SFX_FROSTBITESTAFF: 'assets/audio/SFX_FROSTBITESTAFF.mp3',
  SFX_THUNDERSTORMSTAFF: 'assets/audio/SFX_THUNDERSTORMSTAFF.mp3',
  SFX_HOLYBALL: 'assets/audio/SFX_HOLYBALL.mp3',
  SFX_DARK: 'assets/audio/SFX_DARK.mp3',
  SFX_ACIDRAINSTAFF: 'assets/audio/SFX_ACIDRAINSTAFF.mp3',
  SFX_ARMAGEDDONSTAFF: 'assets/audio/SFX_ARMAGEDDONSTAFF.mp3',
  SFX_AZARATIUSAXE: 'assets/audio/SFX_AZARATIUSAXE.mp3',
  SFX_BLAZINGSTAFF: 'assets/audio/SFX_BLAZINGSTAFF.mp3',
  SFX_BOLTHAMMER: 'assets/audio/SFX_BOLTHAMMER.mp3',
  SFX_FROSTAXE: 'assets/audio/SFX_FROSTAXE.mp3',
  SFX_ICESTORM: 'assets/audio/SFX_ICESTORM.mp3',
  SFX_IMARAIL: 'assets/audio/SFX_IMARAIL.mp3',
  SFX_LIGHTNINGSTAFF: 'assets/audio/SFX_LIGHTNINGSTAFF.mp3',
  SFX_LIGHTNINGSTAFF_2: 'assets/audio/SFX_LIGHTNINGSTAFF_2.mp3',
  SFX_OKKORAZ: 'assets/audio/SFX_OKKORAZ.mp3',
  SFX_PLAGUESPIKE: 'assets/audio/SFX_PLAGUESPIKE.mp3',
  SFX_PYROBLADE: 'assets/audio/SFX_PYROBLADE.mp3',
  SFX_SOLARSTAFF: 'assets/audio/SFX_SOLARSTAFF.mp3',
  SFX_UNTMORI: 'assets/audio/SFX_UNTMORI.mp3',
  SFX_VASSPOTANAXSTAFF: 'assets/audio/SFX_VASSPOTANAXSTAFF.mp3',
  SFX_XONAXSTAFF: 'assets/audio/SFX_XONAXSTAFF.mp3',
  SFX_YASURSTAFF: 'assets/audio/SFX_YASURSTAFF.mp3',
  SFX_ZAMAROTH: 'assets/audio/SFX_ZAMAROTH.mp3',
};

export const ARTILLERY_VEC_MAP: Record<ArtilleryVisual, { key: string; url: string }> = {
  ballista: { key: 'vec_ballista', url: 'assets/vectors/IDLE_BALISTA/f000.svg' },
  catapult: { key: 'vec_catapult', url: 'assets/vectors/IDLE_CATAPULT/f000.svg' },
  cannon: { key: 'vec_cannon', url: 'assets/vectors/IDLE_CANNON/f000.svg' },
  undead_catapult: { key: 'vec_undead_catapult', url: 'assets/vectors/IDLE_UNDEADCATAPULT/f000.svg' },
  steam_chariot: { key: 'vec_steam_chariot', url: 'assets/vectors/IDLE_STEAMCHARIOT/f000.svg' },
  plague_cannon: { key: 'vec_plague_cannon', url: 'assets/vectors/IDLE_PLAGUECANNON/f000.svg' },
  giant_flamer: { key: 'vec_giant_flamer', url: 'assets/vectors/IDLE_GIANTFLAMER/f000.svg' },
  steam_behemoth: { key: 'vec_steam_behemoth', url: 'assets/vectors/IDLE_STEAMBEHEMOTH/f000.svg' },
  auto_catapult: { key: 'vec_auto_catapult', url: 'assets/vectors/IDLE_AUTOCATAPULT/f000.svg' },
  rusty_cannon: { key: 'vec_rusty_cannon', url: 'assets/vectors/IDLE_RUSTYCANNON/f000.svg' },
};

export const CREATURE_SLOTS = [
  'ASSET_HEAD', 'ASSET_BODY', 'ASSET_ARMS01', 'ASSET_ARMS02',
  'ASSET_HANDS', 'ASSET_LEGS01', 'ASSET_LEGS02', 'ASSET_FOOTS', 'ASSET_BACK',
] as const;

export const ARMOR_SLOTS = [
  'ASSET_ARMOR_BODY', 'ASSET_ARMOR_HEAD', 'ASSET_ARMOR_ARMS',
  'ASSET_ARMOR_SHOULDER', 'ASSET_ARMOR_LEGS',
] as const;

export const HORSE_SLOTS = [
  'ASSET_HORSE_BODY', 'ASSET_HORSE_HEAD', 'ASSET_HORSE_NECK', 'ASSET_HORSE_TAIL',
  'ASSET_HORSE_LEG', 'ASSET_HORSE_LEG01', 'ASSET_HORSE_LEG02', 'ASSET_HORSE_LEG03',
  'ASSET_HORSE_LEG04', 'ASSET_HORSE_LEG05', 'ASSET_HORSE_SABOT', 'ASSET_HORSE_SABOT01',
] as const;

export const ANIMAL_SLOTS = [
  'ASSET_ANIMAL_BODY', 'ASSET_ANIMAL_HEAD', 'ASSET_ANIMAL_LEG', 'ASSET_ANIMAL_LEG01',
  'ASSET_ANIMAL_LEG02', 'ASSET_ANIMAL_LEG03', 'ASSET_ANIMAL_LEG04', 'ASSET_ANIMAL_LEG05',
  'ASSET_ANIMAL_SABOT', 'ASSET_ANIMAL_SABOT1', 'ASSET_ANIMAL_TAIL',
] as const;

export function rigPartKey(slot: string, frame: number): string {
  return `rig_${slot}_${frame}`;
}

export function rigPartUrl(slot: string, frame: number): string {
  return `assets/rig_parts/${slot}/f${frame.toString().padStart(3, '0')}.svg`;
}

export function itemIconKey(slot: EquipSlot, vf: number): string {
  return `icon_${slot}_${vf}`;
}

export function itemIconUrl(slot: EquipSlot, vf: number): string {
  return `assets/item_icons/${slot}/f${vf.toString().padStart(3, '0')}.svg`;
}

// Fast BootScene preload list (starter rigs + 10 artillery vectors + larva + arrow; rare items stream on demand)
export function buildRequiredRigSvgList(): Array<{ key: string; url: string }> {
  const map = new Map<string, string>();
  const add = (slot: string, frame: number) => map.set(rigPartKey(slot, frame), rigPartUrl(slot, frame));

  for (const frame of [2, 3, 5, 7, 10, 12, 13, 14, 15]) {
    for (const slot of CREATURE_SLOTS) {
      if (slot !== 'ASSET_BACK' || frame === 13 || frame === 14) add(slot, frame);
    }
  }
  for (const frame of [5, 8, 16, 25]) {
    add('ASSET_ARMOR_BODY', frame);
    add('ASSET_ARMOR_SHOULDER', frame);
    if (frame !== 8) add('ASSET_ARMOR_HEAD', frame);
  }
  for (const frame of [2, 3, 10, 13, 14, 16, 17, 21, 30, 36, 50, 52, 54, 57, 58, 61, 65, 99]) {
    add('ASSET_WEAPON', frame);
  }
  for (const frame of [2, 7, 15, 23, 25]) add('ASSET_SHIELD', frame);

  for (const v of Object.values(ARTILLERY_VEC_MAP)) map.set(v.key, v.url);
  map.set('vec_larva', 'assets/vectors/ANIM_LARVA/f000.svg');
  map.set('vec_proj_arrow', 'assets/rig_parts/ASSET_WEAPON/f099.svg');
  return Array.from(map.entries()).map(([key, url]) => ({ key, url }));
}

export function buildAllItemIconSvgList(): Array<{ key: string; url: string }> {
  const map = new Map<string, string>();
  for (const item of ALL_EQUIPMENT) {
    const vf = item.visualFrame ?? 2;
    map.set(itemIconKey(item.slot, vf), itemIconUrl(item.slot, vf));
  }
  return Array.from(map.entries()).map(([key, url]) => ({ key, url }));
}
