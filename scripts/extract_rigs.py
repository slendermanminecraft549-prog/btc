"""Extract exact Flash skeletal rig animations, all rig frames, 344 item icons & siege vectors from Battle Cry SWF."""
from __future__ import annotations

import json
import struct
import zlib
from pathlib import Path

from extract_vectors import (
    mul_mat,
    parse_shape_to_svg_elements,
    parse_sprite_frame_glows,
    parse_sprite_frames,
)

_SWF_LOCAL = Path(r"e:\battle cry\btc\game gốc\Battle Cry Age of Myths.swf")
_SWF_FALLBACK = Path(r"e:\battle cry\btc\Battle Cry Age of Myths.swf")
SWF_PATH = _SWF_LOCAL if _SWF_LOCAL.exists() else _SWF_FALLBACK
OUT_RIG_DIR = Path(r"e:\battle cry\btc\public\assets\rig_parts")
OUT_ICON_DIR = Path(r"e:\battle cry\btc\public\assets\item_icons")
OUT_VEC_DIR = Path(r"e:\battle cry\btc\public\assets\vectors")
OUT_RIG_JSON = Path(r"e:\battle cry\btc\public\assets\rig_data.json")
DEBUG_HTML = Path(r"e:\battle cry\btc\public\debug_parts.html")

# All leaf ASSET_* slots that make up a Battle Cry skeletal character (including Horse & Boar/Rhino/MechBeast)
LEAF_ASSETS = [
    "ASSET_HEAD",
    "ASSET_BODY",
    "ASSET_ARMS01",
    "ASSET_ARMS02",
    "ASSET_HANDS",
    "ASSET_LEGS01",
    "ASSET_LEGS02",
    "ASSET_FOOTS",
    "ASSET_BACK",
    "ASSET_ARMOR_BODY",
    "ASSET_ARMOR_HEAD",
    "ASSET_ARMOR_ARMS",
    "ASSET_ARMOR_SHOULDER",
    "ASSET_ARMOR_LEGS",
    "ASSET_WEAPON",
    "ASSET_SHIELD",
    "ASSET_HORSE_BODY",
    "ASSET_HORSE_HEAD",
    "ASSET_HORSE_NECK",
    "ASSET_HORSE_TAIL",
    "ASSET_HORSE_LEG",
    "ASSET_HORSE_LEG01",
    "ASSET_HORSE_LEG02",
    "ASSET_HORSE_LEG03",
    "ASSET_HORSE_LEG04",
    "ASSET_HORSE_LEG05",
    "ASSET_HORSE_SABOT",
    "ASSET_HORSE_SABOT01",
    "ASSET_ANIMAL_BODY",
    "ASSET_ANIMAL_HEAD",
    "ASSET_ANIMAL_LEG",
    "ASSET_ANIMAL_LEG01",
    "ASSET_ANIMAL_LEG02",
    "ASSET_ANIMAL_LEG03",
    "ASSET_ANIMAL_LEG04",
    "ASSET_ANIMAL_LEG05",
    "ASSET_ANIMAL_SABOT",
    "ASSET_ANIMAL_SABOT1",
    "ASSET_ANIMAL_TAIL",
]

ANIM_CLIPS = {
    "idle_1hand": "com.battlecry.exported.IDLE_1HANDEDWEAPON",
    "walk_1hand": "com.battlecry.exported.WALK_1HANDEDWEAPON",
    "attack_1hand": "com.battlecry.exported.ATTACK_1HANDEDWEAPON_01",
    "attack_1hand_02": "com.battlecry.exported.ATTACK_1HANDEDWEAPON_02",
    "attack_1hand_03": "com.battlecry.exported.ATTACK_1HANDEDWEAPON_03",
    "idle_2hand": "com.battlecry.exported.IDLE_2HANDEDWEAPON",
    "walk_2hand": "com.battlecry.exported.WALK_2HANDEDWEAPON",
    "attack_2hand": "com.battlecry.exported.ATTACK_2HANDEDWEAPON_01",
    "attack_2hand_02": "com.battlecry.exported.ATTACK_2HANDEDWEAPON_02",
    "attack_2hand_03": "com.battlecry.exported.ATTACK_2HANDEDWEAPON_03",
    "idle_spear": "com.battlecry.exported.IDLE_SPEAR",
    "walk_spear": "com.battlecry.exported.WALK_SPEAR",
    "attack_spear": "com.battlecry.exported.ATTACK_SPEAR_01",
    "attack_spear_02": "com.battlecry.exported.ATTACK_SPEAR_02",
    "attack_spear_03": "com.battlecry.exported.ATTACK_SPEAR_03",
    "idle_bow": "com.battlecry.exported.IDLE_BOW",
    "walk_bow": "com.battlecry.exported.WALK_BOW",
    "attack_bow": "com.battlecry.exported.ATTACK_BOW",
    "idle_musket": "com.battlecry.exported.IDLE_MUSKET",
    "walk_musket": "com.battlecry.exported.WALK_MUSKET",
    "attack_musket": "com.battlecry.exported.ATTACK_MUSKET_01",
    "attack_musket_02": "com.battlecry.exported.ATTACK_MUSKET_02",
    "attack_musket_03": "com.battlecry.exported.ATTACK_MUSKET_03",
    "attack_pistol": "com.battlecry.exported.ATTACK_PISTOL_01",
    "attack_pistol_02": "com.battlecry.exported.ATTACK_PISTOL_02",
    "attack_pistol_03": "com.battlecry.exported.ATTACK_PISTOL_03",
    "attack_magic": "com.battlecry.exported.ATTACK_MAGIC",
    "idle_horse": "com.battlecry.exported.IDLE_1HANDEDWEAPON_HORSE",
    "walk_horse": "com.battlecry.exported.WALK_1HANDEDWEAPON_HORSE",
    "attack_horse": "com.battlecry.exported.ATTACK_1HANDEDWEAPON_HORSE",
    "attack_2hand_horse": "com.battlecry.exported.ATTACK_2HANDEDWEAPON_HORSE",
    "attack_spear_horse": "com.battlecry.exported.ATTACK_SPEAR_HORSE",
    "idle_bow_horse": "com.battlecry.exported.IDLE_BOW_HORSE",
    "walk_bow_horse": "com.battlecry.exported.WALK_BOW_HORSE",
    "attack_bow_horse": "com.battlecry.exported.ATTACK_BOW_HORSE",
    "attack_musket_horse": "com.battlecry.exported.ATTACK_MUSKET_HORSE",
    "attack_pistol_horse": "com.battlecry.exported.ATTACK_PISTOL_HORSE",
    "idle_boar": "com.battlecry.exported.IDLE_1HANDEDWEAPON_BOAR",
    "walk_boar": "com.battlecry.exported.WALK_1HANDEDWEAPON_BOAR",
    "attack_boar": "com.battlecry.exported.ATTACK_1HANDEDWEAPON_BOAR",
    "attack_2hand_boar": "com.battlecry.exported.ATTACK_2HANDEDWEAPON_BOAR",
    "attack_spear_boar": "com.battlecry.exported.ATTACK_SPEAR_BOAR",
    "idle_bow_boar": "com.battlecry.exported.IDLE_BOW_BOAR",
    "walk_bow_boar": "com.battlecry.exported.WALK_BOW_BOAR",
    "attack_bow_boar": "com.battlecry.exported.ATTACK_BOW_BOAR",
    "attack_musket_boar": "com.battlecry.exported.ATTACK_MUSKET_BOAR",
    "attack_pistol_boar": "com.battlecry.exported.ATTACK_PISTOL_BOAR",
    # Death (3)
    "die": "com.battlecry.exported.DIE",
    "die_horse": "com.battlecry.exported.DIE_HORSE",
    "die_boar": "com.battlecry.exported.DIE_BOAR",
    # Aim (6)
    "aim_bow": "com.battlecry.exported.AIM_BOW",
    "aim_bow_horse": "com.battlecry.exported.AIM_BOW_HORSE",
    "aim_bow_boar": "com.battlecry.exported.AIM_BOW_BOAR",
    "aim_musket": "com.battlecry.exported.AIM_MUSKET",
    "aim_musket_horse": "com.battlecry.exported.AIM_MUSKET_HORSE",
    "aim_musket_boar": "com.battlecry.exported.AIM_MUSKET_BOAR",
    # WalkAim (6)
    "walkaim_bow": "com.battlecry.exported.WALKAIM_BOW",
    "walkaim_bow_horse": "com.battlecry.exported.WALKAIM_BOW_HORSE",
    "walkaim_bow_boar": "com.battlecry.exported.WALKAIM_BOW_BOAR",
    "walkaim_musket": "com.battlecry.exported.WALKAIM_MUSKET",
    "walkaim_musket_horse": "com.battlecry.exported.WALKAIM_MUSKET_HORSE",
    "walkaim_musket_boar": "com.battlecry.exported.WALKAIM_MUSKET_BOAR",
    # IdleReload (6)
    "idlereload_bow": "com.battlecry.exported.IDLERELOAD_BOW",
    "idlereload_bow_horse": "com.battlecry.exported.IDLERELOAD_BOW_HORSE",
    "idlereload_bow_boar": "com.battlecry.exported.IDLERELOAD_BOW_BOAR",
    "idlereload_musket": "com.battlecry.exported.IDLERELOAD_MUSKET",
    "idlereload_musket_horse": "com.battlecry.exported.IDLERELOAD_MUSKET_HORSE",
    "idlereload_musket_boar": "com.battlecry.exported.IDLERELOAD_MUSKET_BOAR",
    # WalkReload (6)
    "walkreload_bow": "com.battlecry.exported.WALKRELOAD_BOW",
    "walkreload_bow_horse": "com.battlecry.exported.WALKRELOAD_BOW_HORSE",
    "walkreload_bow_boar": "com.battlecry.exported.WALKRELOAD_BOW_BOAR",
    "walkreload_musket": "com.battlecry.exported.WALKRELOAD_MUSKET",
    "walkreload_musket_horse": "com.battlecry.exported.WALKRELOAD_MUSKET_HORSE",
    "walkreload_musket_boar": "com.battlecry.exported.WALKRELOAD_MUSKET_BOAR",
    # WalkAttack (18)
    "walkattack_1hand": "com.battlecry.exported.WALKATTACK_1HANDEDWEAPON",
    "walkattack_1hand_horse": "com.battlecry.exported.WALKATTACK_1HANDEDWEAPON_HORSE",
    "walkattack_1hand_boar": "com.battlecry.exported.WALKATTACK_1HANDEDWEAPON_BOAR",
    "walkattack_2hand": "com.battlecry.exported.WALKATTACK_2HANDEDWEAPON",
    "walkattack_2hand_horse": "com.battlecry.exported.WALKATTACK_2HANDEDWEAPON_HORSE",
    "walkattack_2hand_boar": "com.battlecry.exported.WALKATTACK_2HANDEDWEAPON_BOAR",
    "walkattack_spear": "com.battlecry.exported.WALKATTACK_SPEAR",
    "walkattack_spear_horse": "com.battlecry.exported.WALKATTACK_SPEAR_HORSE",
    "walkattack_spear_boar": "com.battlecry.exported.WALKATTACK_SPEAR_BOAR",
    "walkattack_bow": "com.battlecry.exported.WALKATTACK_BOW",
    "walkattack_bow_horse": "com.battlecry.exported.WALKATTACK_BOW_HORSE",
    "walkattack_bow_boar": "com.battlecry.exported.WALKATTACK_BOW_BOAR",
    "walkattack_musket": "com.battlecry.exported.WALKATTACK_MUSKET",
    "walkattack_musket_horse": "com.battlecry.exported.WALKATTACK_MUSKET_HORSE",
    "walkattack_musket_boar": "com.battlecry.exported.WALKATTACK_MUSKET_BOAR",
    "walkattack_pistol": "com.battlecry.exported.WALKATTACK_PISTOL",
    "walkattack_pistol_horse": "com.battlecry.exported.WALKATTACK_PISTOL_HORSE",
    "walkattack_pistol_boar": "com.battlecry.exported.WALKATTACK_PISTOL_BOAR",
    # Run (5)
    "run_1hand": "com.battlecry.exported.RUN_1HANDEDWEAPON",
    "run_2hand": "com.battlecry.exported.RUN_2HANDEDWEAPON",
    "run_bow": "com.battlecry.exported.RUN_BOW",
    "run_musket": "com.battlecry.exported.RUN_MUSKET",
    "run_spear": "com.battlecry.exported.RUN_SPEAR",
    # DashAttack (3)
    "dashattack_1hand": "com.battlecry.exported.DASHATTACK_1HANDEDWEAPON",
    "dashattack_2hand": "com.battlecry.exported.DASHATTACK_2HANDEDWEAPON",
    "dashattack_spear": "com.battlecry.exported.ATTACKDASH_SPEAR",
    # Gather Magic & Mounted Magic (10)
    "idle_gathermagic": "com.battlecry.exported.IDLE_GATHERMAGIC",
    "idle_gathermagic_horse": "com.battlecry.exported.IDLE_GATHERMAGIC_HORSE",
    "idle_gathermagic_boar": "com.battlecry.exported.IDLE_GATHERMAGIC_BOAR",
    "walk_gathermagic": "com.battlecry.exported.WALK_GATHERMAGIC",
    "walk_gathermagic_horse": "com.battlecry.exported.WALK_GATHERMAGIC_HORSE",
    "walk_gathermagic_boar": "com.battlecry.exported.WALK_GATHERMAGIC_BOAR",
    "attackidle_magic_horse": "com.battlecry.exported.ATTACKIDLE_MAGIC_HORSE",
    "attackidle_magic_boar": "com.battlecry.exported.ATTACKIDLE_MAGIC_BOAR",
    "attackwalk_magic_horse": "com.battlecry.exported.ATTACKWALK_MAGIC_HORSE",
    "attackwalk_magic_boar": "com.battlecry.exported.ATTACKWALK_MAGIC_BOAR",
}

# SWF itemEquipement (cid=1094) per-slot orientation (weapons rotated 45 deg clockwise)
ITEM_EQUIP_MATS: dict[str, tuple[float, float, float, float, float, float]] = {
    "creature": (1.0, 0.0, 0.0, 1.0, 0.0, 0.0),
    "weapon": (0.7071075439453125, 0.7071075439453125, -0.7071075439453125, 0.7071075439453125, 0.0, 0.0),
    "shield": (1.0, 0.0, 0.0, 1.0, 0.0, 0.0),
    "armor": (1.0, 0.0, 0.0, 1.0, 0.0, 0.0),
    "special": (1.0, 0.0, 0.0, 1.0, 0.0, 0.0),
}

# EQUIPEMENTVIEWSQUARE (cid=2699) -> itemEquipement (cid=1094) 5 frames:
ICON_SPRITE_CIDS = {
    "creature": 488,
    "weapon": 717,
    "shield": 830,
    "armor": 989,
    "special": 1093,
}

STANDALONE_VECTORS = [
    "IDLE_BALISTA",
    "IDLE_CATAPULT",
    "IDLE_CANNON",
    "IDLE_UNDEADCATAPULT",
    "IDLE_STEAMCHARIOT",
    "IDLE_PLAGUECANNON",
    "IDLE_GIANTFLAMER",
    "IDLE_STEAMBEHEMOTH",
    "IDLE_AUTOCATAPULT",
    "IDLE_RUSTYCANNON",
    "ANIM_LARVA",
]


def main() -> None:
    OUT_RIG_DIR.mkdir(parents=True, exist_ok=True)
    OUT_ICON_DIR.mkdir(parents=True, exist_ok=True)
    OUT_VEC_DIR.mkdir(parents=True, exist_ok=True)

    with SWF_PATH.open("rb") as f:
        f.read(8)
        data = zlib.decompress(f.read())

    nbits = data[0] >> 3
    pos = (5 + nbits * 4 + 7) // 8 + 4

    shapes_raw: dict[int, tuple[int, bytes]] = {}
    sprites_raw: dict[int, bytes] = {}
    sym_by_name: dict[str, int] = {}

    while pos + 2 <= len(data):
        h = struct.unpack_from("<H", data, pos)[0]
        pos += 2
        t, l = h >> 6, h & 0x3F
        if l == 0x3F:
            l = struct.unpack_from("<I", data, pos)[0]
            pos += 4
        body = data[pos : pos + l]
        pos += l
        if t in (2, 22, 32, 83):
            shapes_raw[struct.unpack_from("<H", body, 0)[0]] = (t, body)
        elif t == 39:
            sprites_raw[struct.unpack_from("<H", body, 0)[0]] = body
        elif t == 76:
            cnt = struct.unpack_from("<H", body, 0)[0]
            p = 2
            for _ in range(cnt):
                cid = struct.unpack_from("<H", body, p)[0]
                p += 2
                end = body.index(b"\x00", p)
                name = body[p:end].decode("utf-8", "replace")
                sym_by_name[name] = cid
                p = end + 1
        elif t == 0:
            break

    leaf_id_to_slot: dict[int, str] = {}
    for slot in LEAF_ASSETS:
        cid = sym_by_name.get("com.battlecry.exported." + slot)
        if cid:
            leaf_id_to_slot[cid] = slot

    sprite_cache: dict[int, list[dict[int, tuple[int, tuple[float, float, float, float, float, float]]]]] = {}
    shape_cache: dict[int, tuple[tuple[float, float, float, float], list[str]]] = {}

    def get_sprite(cid: int):
        if cid not in sprite_cache:
            sprite_cache[cid] = parse_sprite_frames(sprites_raw[cid])
        return sprite_cache[cid]

    def get_shape(cid: int, defs_out: list[str] | None = None, grad_counter: list[int] | None = None):
        if defs_out is None and cid in shape_cache:
            return shape_cache[cid]
        t, b = shapes_raw[cid]
        res = parse_shape_to_svg_elements(t, b, defs_out, grad_counter)
        if defs_out is None:
            shape_cache[cid] = res
        return res

    def collect_bones(
        cid: int,
        mat: tuple[float, float, float, float, float, float],
        frame_idx: int,
        out: list[dict[str, object]],
        depth_guard: int = 0,
    ) -> None:
        if depth_guard > 8:
            return
        if cid in leaf_id_to_slot:
            out.append({"slot": leaf_id_to_slot[cid], "m": [round(v, 4) for v in mat]})
            return
        if cid not in sprites_raw:
            return
        frames = get_sprite(cid)
        if not frames:
            return
        fr = frames[min(frame_idx, len(frames) - 1)]
        for dep in sorted(fr.keys()):
            child_id, child_mat = fr[dep]
            collect_bones(child_id, mul_mat(mat, child_mat), 0, out, depth_guard + 1)

    # 1. Extract 6 keyframes per skeletal animation clip (8 inclusive keyframes for death clips)
    animations: dict[str, list[list[dict[str, object]]]] = {}
    for clip_key, full_name in ANIM_CLIPS.items():
        cid = sym_by_name.get(full_name)
        if not cid or cid not in sprites_raw:
            print(f"WARN: clip {clip_key} ({full_name}) missing")
            continue
        frames = get_sprite(cid)
        n = len(frames)
        if clip_key.startswith("die"):
            count = 8
            sample_indices = [round(i * (n - 1) / (count - 1)) for i in range(count)] if n > 1 else [0]
        else:
            sample_indices = [min(n - 1, int(i * n / 6)) for i in range(6)]
        clip_frames: list[list[dict[str, object]]] = []
        for fi in sample_indices:
            bones: list[dict[str, object]] = []
            collect_bones(cid, (1.0, 0.0, 0.0, 1.0, 0.0, 0.0), fi, bones)
            clip_frames.append(bones)
        animations[clip_key] = clip_frames
        print(f"Rig {clip_key:24s}: {len(clip_frames)} keyframes, {len(clip_frames[0])} bones/frame")

    # 2. Recursive SVG renderer
    def render_leaf_svg(
        cid: int,
        mat: tuple[float, float, float, float, float, float],
        frame_idx: int,
        groups: list[str],
        bbox: list[float],
        defs_out: list[str],
        grad_counter: list[int],
        guard: int = 0,
    ) -> None:
        if guard > 10:
            return
        if cid in shapes_raw:
            (x0, x1, y0, y1), elems = get_shape(cid, defs_out, grad_counter)
            a, b, c, d, tx, ty = mat
            for px, py in ((x0, y0), (x1, y0), (x0, y1), (x1, y1)):
                wx = a * px + c * py + tx
                wy = b * px + d * py + ty
                bbox[0] = min(bbox[0], wx)
                bbox[1] = max(bbox[1], wx)
                bbox[2] = min(bbox[2], wy)
                bbox[3] = max(bbox[3], wy)
            groups.append(
                f'<g transform="matrix({a:.4f},{b:.4f},{c:.4f},{d:.4f},{tx:.2f},{ty:.2f})">{"".join(elems)}</g>'
            )
        elif cid in sprites_raw:
            frames = get_sprite(cid)
            if not frames:
                return
            fr = frames[min(frame_idx, len(frames) - 1)]
            for dep in sorted(fr.keys()):
                child_id, child_mat = fr[dep]
                render_leaf_svg(child_id, mul_mat(mat, child_mat), 0, groups, bbox, defs_out, grad_counter, guard + 1)

    # 3. Export ALL frames of every LEAF_ASSETS slot into public/assets/rig_parts/<slot>/f<NNN>.svg
    parts_meta: dict[str, dict[str, list[float]]] = {}
    total_rig_svgs = 0
    for slot in LEAF_ASSETS:
        cid = sym_by_name.get("com.battlecry.exported." + slot)
        if not cid or cid not in sprites_raw:
            continue
        frames = get_sprite(cid)
        sub_dir = OUT_RIG_DIR / slot
        sub_dir.mkdir(parents=True, exist_ok=True)
        parts_meta[slot] = {}
        for fi in range(len(frames)):
            groups: list[str] = []
            defs_out: list[str] = []
            grad_counter = [0]
            bbox = [1e9, -1e9, 1e9, -1e9]
            render_leaf_svg(cid, (1.0, 0.0, 0.0, 1.0, 0.0, 0.0), fi, groups, bbox, defs_out, grad_counter)
            if not groups or bbox[1] <= bbox[0] or bbox[3] <= bbox[2]:
                continue
            pad = 2.0
            vx = round(bbox[0] - pad, 2)
            vy = round(bbox[2] - pad, 2)
            vw = round(max(4.0, bbox[1] - bbox[0] + pad * 2), 2)
            vh = round(max(4.0, bbox[3] - bbox[2] + pad * 2), 2)
            defs_xml = f'<defs>{"".join(defs_out)}</defs>' if defs_out else ""
            svg = (
                f'<svg xmlns="http://www.w3.org/2000/svg" width="{vw}" height="{vh}" '
                f'viewBox="{vx} {vy} {vw} {vh}">{defs_xml}{"".join(groups)}</svg>'
            )
            (sub_dir / f"f{fi:03d}.svg").write_text(svg, encoding="utf-8")
            parts_meta[slot][str(fi)] = [vx, vy, vw, vh]
            total_rig_svgs += 1

    OUT_RIG_JSON.write_text(
        json.dumps({"animations": animations, "parts": parts_meta}, separators=(",", ":")),
        encoding="utf-8",
    )
    print(f"Exported {total_rig_svgs} rig part SVGs; saved rig_data.json ({OUT_RIG_JSON.stat().st_size} bytes)")

    # 4. Export all 5 EQUIPEMENTVIEWSQUARE icon MovieClips into public/assets/item_icons/<slot>/f<NNN>.svg
    total_icon_svgs = 0
    for slot_name, cid in ICON_SPRITE_CIDS.items():
        if cid not in sprites_raw:
            print(f"WARN: icon cid {cid} ({slot_name}) missing")
            continue
        frames = get_sprite(cid)
        frame_glows = parse_sprite_frame_glows(sprites_raw[cid])
        root_mat = ITEM_EQUIP_MATS[slot_name]
        sub_dir = OUT_ICON_DIR / slot_name
        sub_dir.mkdir(parents=True, exist_ok=True)
        exported_slot = 0
        for fi in range(len(frames)):
            groups = []
            defs_out = []
            grad_counter = [0]
            bbox = [1e9, -1e9, 1e9, -1e9]
            render_leaf_svg(cid, root_mat, fi, groups, bbox, defs_out, grad_counter)
            if not groups or bbox[1] <= bbox[0] or bbox[3] <= bbox[2]:
                continue
            glow = frame_glows.get(fi)
            if glow:
                glow_col, _bx, _st = glow
                defs_out.append(
                    f'<filter id="glow" x="-40%" y="-40%" width="180%" height="180%">'
                    f'<feDropShadow dx="0" dy="0" stdDeviation="1.8" flood-color="{glow_col}" flood-opacity="0.92"/>'
                    f"</filter>"
                )
            pad = 5.0 if glow else 2.0
            vx = round(bbox[0] - pad, 2)
            vy = round(bbox[2] - pad, 2)
            vw = round(max(8.0, bbox[1] - bbox[0] + pad * 2), 2)
            vh = round(max(8.0, bbox[3] - bbox[2] + pad * 2), 2)
            defs_xml = f'<defs>{"".join(defs_out)}</defs>' if defs_out else ""
            body_xml = f'<g filter="url(#glow)">{"".join(groups)}</g>' if glow else "".join(groups)
            svg = (
                f'<svg xmlns="http://www.w3.org/2000/svg" width="{vw}" height="{vh}" '
                f'viewBox="{vx} {vy} {vw} {vh}">{defs_xml}{body_xml}</svg>'
            )
            (sub_dir / f"f{fi:03d}.svg").write_text(svg, encoding="utf-8")
            exported_slot += 1
            total_icon_svgs += 1
        print(f"Icon {slot_name:10s}: {exported_slot}/{len(frames)} SVG frames")

    # 5. Export all 10 Artillery idle vectors + ANIM_LARVA into public/assets/vectors/<NAME>/f000.svg
    for vec_name in STANDALONE_VECTORS:
        cid = sym_by_name.get("com.battlecry.exported." + vec_name)
        if not cid or cid not in sprites_raw:
            print(f"WARN: vector {vec_name} missing")
            continue
        sub_dir = OUT_VEC_DIR / vec_name
        sub_dir.mkdir(parents=True, exist_ok=True)
        groups = []
        defs_out = []
        grad_counter = [0]
        bbox = [1e9, -1e9, 1e9, -1e9]
        render_leaf_svg(cid, (1.0, 0.0, 0.0, 1.0, 0.0, 0.0), 0, groups, bbox, defs_out, grad_counter)
        if not groups or bbox[1] <= bbox[0] or bbox[3] <= bbox[2]:
            continue
        pad = 4.0
        vx = round(bbox[0] - pad, 1)
        vy = round(bbox[2] - pad, 1)
        vw = round(max(16.0, bbox[1] - bbox[0] + pad * 2), 1)
        vh = round(max(16.0, bbox[3] - bbox[2] + pad * 2), 1)
        defs_xml = f'<defs>{"".join(defs_out)}</defs>' if defs_out else ""
        svg = (
            f'<svg xmlns="http://www.w3.org/2000/svg" width="{vw}" height="{vh}" '
            f'viewBox="{vx} {vy} {vw} {vh}">{defs_xml}{"".join(groups)}</svg>'
        )
        (sub_dir / "f000.svg").write_text(svg, encoding="utf-8")
        print(f"Vector {vec_name:22s}: {vw}x{vh}")


if __name__ == "__main__":
    main()
