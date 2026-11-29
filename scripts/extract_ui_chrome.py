"""Export Battle Cry Age of Myths SWF UI chrome sprites/shapes to crisp SVGs."""
from __future__ import annotations

import struct
import sys
import zlib
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from extract_vectors import (
    SWF_PATH,
    mul_mat,
    parse_shape_to_svg_elements,
    parse_sprite_frames_rich,
)

OUT_DIR = Path(r"e:\battle cry\btc\public\assets\ui_chrome")

# Text / placeholder character IDs to strip so dynamic i18n labels stay clean.
SKIP_CIDS = {376}

UI_EXPORTS: dict[str, tuple[int, set[int]]] = {
    # TopMenu_Panel_406
    "top_bar_frame": (2212, set()),
    "top_gold_plaque": (2216, set()),
    "top_gold_coins": (2220, set()),
    "top_tab_bg": (2215, set()),
    "btn_option": (2259, set()),
    "btn_army": (2255, set()),
    "btn_collection": (2249, set()),
    "btn_flag": (2239, set()),
    "btn_booster": (2245, set()),
    "btn_campaign": (2235, set()),
    "btn_battlefield": (2261, set()),
    "btn_plus": (2227, set()),
    "btn_survival_mode": (5030, set()),
    # Shared panels, plaques, tabs, arrows, buttons
    "wood_plaque": (2277, set()),
    "rivet_bolt": (346, set()),
    "arrow_side": (2550, set()),
    "arrow_up": (394, set()),
    "arrow_down": (393, set()),
    "tab_left": (2633, set()),
    "btn_rarity": (2736, {2660}),
    "btn_rarity_tan": (2648, set()),
    "btn_consume": (2670, set()),
    "btn_wood_craft": (2690, set()),
    "craft_wood_bg": (2056, set()),
    "craft_connector": (2490, set()),
    "chain_hanging": (343, set()),
    "btn_fight_small": (3552, set()),
    "btn_green": (2763, set()),
    "btn_red_close": (2760, set()),
    # Collection & Crafting
    "collection_panel": (2645, set()),
    "scrollbar_track": (2636, set()),
    "slot_collection": (3601, set()),
    "slot_craft": (2699, set()),
    "craft_consume_box": (2694, set()),
    "craft_wings": (2696, set()),
    "craft_quality_gauge": (2683, {2673, 2675, 2677, 2679, 2681, 2524}),
    "craft_gauge_spike": (2524, set()),
    "craft_bg_panel": (2665, set()),
    # Campaign
    "campaign_banner": (5287, set()),
    "campaign_act_tab": (5288, set()),
    "campaign_list_frame": (5292, set()),
    "campaign_stage_row": (4259, {3552, 4251}),
    # Army Formation (ARMYCREATION_SCREEN)
    "army_strip_panel": (2124, set()),
    "army_strip_plaque": (2126, set()),
    "army_strip_arrow": (2152, set()),
    "army_strip_slot": (2144, set()),
    "army_strip_slot_sel": (2146, set()),
    "army_main_panel": (2021, set()),
    "army_preset_tab_bg": (2016, set()),
    "army_preset_btn": (2179, {2177}),
    "army_preset_btn_active": (2200, {2177}),
    "army_preset_btn_locked": (2189, {2181}),
    "army_points_box": (2122, {2121}),
    "army_info_box": (2033, set()),
    "army_squad_col": (2036, set()),
    "army_squad_cell": (2046, set()),
    "army_squad_speed_btn": (2049, set()),
    "btn_army_new": (2134, {2133}),
    "btn_army_edit": (2139, {2138}),
    "btn_army_delete": (2142, {2141}),
    "btn_army_rename": (2275, {2274}),
    "btn_army_save": (2028, {2027}),
    "btn_army_reset": (2031, {2030}),
    # Unit Creation, Booster, Flag
    "unit_create_left_bg": (4347, set()),
    "unit_create_bottom_bar": (2372, set()),
    "unit_equip_slot": (356, set()),
    "unit_creature_bar": (4378, {376}),
    "unit_item_grid_bg": (4386, set()),
    "btn_save_unit": (4348, {2027}),
    "btn_cancel_unit": (3607, set()),
    "booster_shelf": (4458, set()),
    "booster_info_panel": (3049, set()),
    "flag_picker_panel": (5074, set()),
    "flag_preview_panel": (5077, set()),
    # In-Game HUD & Modals
    "ingame_hud_bar": (3200, set()),
    "btn_hud_x1": (3205, set()),
    "btn_hud_x2": (3208, set()),
    "btn_hud_pause": (3212, set()),
    "btn_hud_play": (3216, set()),
    "btn_hud_concede": (3232, {3231}),
    "modal_ornate_panel": (3141, set()),
}


def load_swf_defs() -> tuple[dict[int, tuple[int, bytes]], dict[int, bytes], set[int]]:
    with SWF_PATH.open("rb") as f:
        f.read(8)
        data = zlib.decompress(f.read())
    nbits = data[0] >> 3
    pos = (5 + nbits * 4 + 7) // 8 + 4
    shapes: dict[int, tuple[int, bytes]] = {}
    sprites: dict[int, bytes] = {}
    texts: set[int] = set()
    while pos + 2 <= len(data):
        h = struct.unpack_from("<H", data, pos)[0]
        pos += 2
        t, l = h >> 6, h & 0x3F
        if l == 0x3F:
            l = struct.unpack_from("<I", data, pos)[0]
            pos += 4
        body = data[pos : pos + l]
        pos += l
        if t == 0:
            break
        if t in (2, 22, 32, 83):
            shapes[struct.unpack_from("<H", body, 0)[0]] = (t, body)
        elif t == 39:
            sprites[struct.unpack_from("<H", body, 0)[0]] = body
        elif t in (11, 33, 37):
            texts.add(struct.unpack_from("<H", body, 0)[0])
    return shapes, sprites, texts


def render_cid_svg(
    root_cid: int,
    extra_skip: set[int],
    shapes: dict[int, tuple[int, bytes]],
    sprites: dict[int, bytes],
    texts: set[int],
) -> str:
    groups: list[str] = []
    defs_out: list[str] = []
    grad_counter = [0]
    bounds_list: list[tuple[float, float, float, float]] = []

    def walk(
        cid: int,
        mat: tuple[float, float, float, float, float, float],
        alpha: float = 1.0,
        dg: int = 0,
    ) -> None:
        if dg > 10 or cid in SKIP_CIDS or cid in extra_skip or cid in texts:
            return
        if cid in shapes:
            t, body = shapes[cid]
            b, elems = parse_shape_to_svg_elements(t, body, defs_out, grad_counter)
            if not elems:
                return
            x0, x1, y0, y1 = b
            pts = [
                (mat[0] * x + mat[2] * y + mat[4], mat[1] * x + mat[3] * y + mat[5])
                for x in (x0, x1)
                for y in (y0, y1)
            ]
            bounds_list.append((
                min(p[0] for p in pts),
                max(p[0] for p in pts),
                min(p[1] for p in pts),
                max(p[1] for p in pts),
            ))
            a, b_m, c, d, tx, ty = mat
            op = f' opacity="{alpha:.3f}"' if alpha < 0.999 else ""
            groups.append(
                f'<g transform="matrix({a:.4f},{b_m:.4f},{c:.4f},{d:.4f},{tx:.2f},{ty:.2f})"{op}>'
                f'{"".join(elems)}</g>'
            )
        elif cid in sprites:
            frames = parse_sprite_frames_rich(sprites[cid])
            if not frames:
                return
            for dep in sorted(frames[0].keys()):
                ch_id, ch_mat, ch_alpha, _ = frames[0][dep]
                walk(ch_id, mul_mat(mat, ch_mat), alpha * ch_alpha, dg + 1)

    walk(root_cid, (1.0, 0.0, 0.0, 1.0, 0.0, 0.0))
    if not bounds_list:
        return '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"/>'
    min_x = min(b[0] for b in bounds_list) - 1.0
    max_x = max(b[1] for b in bounds_list) + 1.0
    min_y = min(b[2] for b in bounds_list) - 1.0
    max_y = max(b[3] for b in bounds_list) + 1.0
    w = max(2.0, max_x - min_x)
    h = max(2.0, max_y - min_y)
    defs_xml = f'<defs>{"".join(defs_out)}</defs>' if defs_out else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w:.1f}" height="{h:.1f}" '
        f'viewBox="{min_x:.2f} {min_y:.2f} {w:.2f} {h:.2f}">'
        f'{defs_xml}{"".join(groups)}</svg>'
    )


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    shapes, sprites, texts = load_swf_defs()
    for name, (cid, extra_skip) in UI_EXPORTS.items():
        svg = render_cid_svg(cid, extra_skip, shapes, sprites, texts)
        (OUT_DIR / f"{name}.svg").write_text(svg, encoding="utf-8")
    print(f"Exported {len(UI_EXPORTS)} UI chrome SVGs to {OUT_DIR}")


if __name__ == "__main__":
    main()
