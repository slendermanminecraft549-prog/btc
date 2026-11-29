import Phaser from 'phaser';
import { gameAudio } from './AudioManager';
import { UI_FONT } from './SwfAssetCatalog';
import { RIG_SVG_LOAD_SCALE } from './ViewportManager';

export const UI_CHROME_NAMES = [
  'top_bar_frame',
  'top_gold_plaque',
  'top_gold_coins',
  'top_tab_bg',
  'btn_option',
  'btn_army',
  'btn_collection',
  'btn_flag',
  'btn_booster',
  'btn_campaign',
  'btn_battlefield',
  'btn_plus',
  'btn_survival_mode',
  'wood_plaque',
  'rivet_bolt',
  'arrow_side',
  'arrow_up',
  'arrow_down',
  'tab_left',
  'btn_rarity',
  'btn_rarity_tan',
  'btn_consume',
  'btn_wood_craft',
  'craft_wood_bg',
  'craft_connector',
  'chain_hanging',
  'btn_fight_small',
  'btn_green',
  'btn_red_close',
  'collection_panel',
  'scrollbar_track',
  'slot_collection',
  'slot_craft',
  'craft_consume_box',
  'craft_wings',
  'craft_quality_gauge',
  'craft_gauge_spike',
  'craft_bg_panel',
  'campaign_banner',
  'campaign_act_tab',
  'campaign_list_frame',
  'campaign_stage_row',
  'army_strip_panel',
  'army_strip_plaque',
  'army_strip_arrow',
  'army_main_panel',
  'army_preset_tab_bg',
  'army_preset_btn',
  'army_preset_btn_active',
  'army_preset_btn_locked',
  'army_points_box',
  'army_info_box',
  'army_squad_col',
  'army_squad_cell',
  'army_squad_speed_btn',
  'btn_army_new',
  'btn_army_edit',
  'btn_army_delete',
  'btn_army_rename',
  'btn_army_save',
  'btn_army_reset',
  'unit_create_left_bg',
  'unit_create_bottom_bar',
  'unit_equip_slot',
  'unit_creature_bar',
  'unit_item_grid_bg',
  'btn_save_unit',
  'btn_cancel_unit',
  'booster_shelf',
  'booster_info_panel',
  'flag_picker_panel',
  'flag_preview_panel',
  'ingame_hud_bar',
  'btn_hud_x1',
  'btn_hud_x2',
  'btn_hud_pause',
  'btn_hud_play',
  'btn_hud_concede',
  'modal_ornate_panel',
] as const;

export type UiChromeName = (typeof UI_CHROME_NAMES)[number];

export function uiChromeKey(name: UiChromeName): string {
  return `ui_chrome_${name}`;
}

export function preloadUiChrome(scene: Phaser.Scene): void {
  for (const name of UI_CHROME_NAMES) {
    const key = uiChromeKey(name);
    if (!scene.textures.exists(key)) {
      scene.load.svg(key, `assets/ui_chrome/${name}.svg`, { scale: RIG_SVG_LOAD_SCALE });
    }
  }
}

export function addUiChromeImage(
  scene: Phaser.Scene,
  name: UiChromeName,
  x: number,
  y: number,
  w?: number,
  h?: number,
): Phaser.GameObjects.Image {
  const img = scene.add.image(x, y, uiChromeKey(name));
  if (w !== undefined && h !== undefined) {
    img.setDisplaySize(w, h);
  } else if (w !== undefined) {
    img.setScale(w / Math.max(1, img.width));
  } else {
    img.setScale(1 / RIG_SVG_LOAD_SCALE);
  }
  return img;
}

export interface SwfSpriteBtnOpts {
  w?: number;
  h?: number;
  label?: string;
  fontSize?: string;
  textColor?: string;
  tooltip?: string;
  flipX?: boolean;
  disabled?: boolean;
}

export interface SwfSpriteBtn {
  container: Phaser.GameObjects.Container;
  img: Phaser.GameObjects.Image;
  label?: Phaser.GameObjects.Text;
  setActive: (active: boolean) => void;
  setEnabled: (enabled: boolean) => void;
}

export function createSwfSpriteButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  name: UiChromeName,
  onClick: () => void,
  opts: SwfSpriteBtnOpts = {},
): SwfSpriteBtn {
  const img = addUiChromeImage(scene, name, 0, 0, opts.w, opts.h);
  if (opts.flipX) img.setFlipX(true);

  const items: Phaser.GameObjects.GameObject[] = [img];
  let label: Phaser.GameObjects.Text | undefined;
  if (opts.label) {
    label = scene.add
      .text(0, 0, opts.label, {
        fontFamily: UI_FONT,
        fontSize: opts.fontSize ?? '11px',
        fontStyle: 'bold',
        color: opts.textColor ?? '#f6ecd6',
        stroke: '#140f0c',
        strokeThickness: 2.5,
        align: 'center',
      })
      .setOrigin(0.5);
    items.push(label);
  }

  const bw = opts.w ?? img.displayWidth;
  const bh = opts.h ?? img.displayHeight;
  const container = scene.add.container(x, y, items);
  container.setSize(bw, bh);
  container.setInteractive({ useHandCursor: true });

  let enabled = !opts.disabled;
  let active = false;
  let tipObj: Phaser.GameObjects.Container | null = null;

  const hideTip = () => {
    tipObj?.destroy(true);
    tipObj = null;
  };

  const refresh = () => {
    if (!enabled) {
      img.setTint(0x52565c);
      img.setAlpha(0.88);
      label?.setColor('#cfc8bc');
      return;
    }
    img.setAlpha(1);
    if (active) {
      img.setTint(0xffc97a);
      label?.setColor('#fff7cc');
    } else {
      img.clearTint();
      label?.setColor(opts.textColor ?? '#f6ecd6');
    }
  };

  container.on('pointerover', () => {
    if (!enabled) return;
    img.setTint(0xfff3cc);
    container.setScale(1.04);
    gameAudio.playSfx(scene, 'SFX_ROLLOVER', 0.2);
    if (opts.tooltip && !tipObj) {
      const tw = Math.max(76, opts.tooltip.length * 7 + 16);
      const bg = scene.add.rectangle(0, 0, tw, 22, 0x161210, 0.94).setStrokeStyle(1, 0xc9a155);
      const txt = scene.add
        .text(0, 0, opts.tooltip, { fontFamily: UI_FONT, fontSize: '10px', fontStyle: 'bold', color: '#f7e6bf' })
        .setOrigin(0.5);
      tipObj = scene.add.container(x, y + bh * 0.5 + 16, [bg, txt]).setDepth(950);
    }
  });
  container.on('pointerout', () => {
    container.setScale(1);
    hideTip();
    refresh();
  });
  container.on('pointerdown', () => {
    if (enabled) container.setScale(0.95);
  });
  container.on('pointerup', () => {
    container.setScale(1);
    hideTip();
    if (!enabled) return;
    gameAudio.playSfx(scene, 'SFX_ONCLICK', 0.45);
    onClick();
  });
  container.once('destroy', hideTip);

  refresh();
  return {
    container,
    img,
    label,
    setActive(next: boolean) {
      active = next;
      refresh();
    },
    setEnabled(next: boolean) {
      enabled = next;
      refresh();
    },
  };
}
