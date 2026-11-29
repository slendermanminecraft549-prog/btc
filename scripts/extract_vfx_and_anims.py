"""Extract all 57 SWF VFX clips (FX_*), 64 Siege animation clips, and 3 ANIM_* clips."""
from __future__ import annotations

import json
import struct
import zlib
from pathlib import Path

from extract_vectors import (
    mul_mat,
    parse_shape_to_svg_elements,
    parse_sprite_frames_rich,
)

_SWF_LOCAL = Path(r"e:\battle cry\btc\game gốc\Battle Cry Age of Myths.swf")
_SWF_FALLBACK = Path(r"e:\battle cry\btc\Battle Cry Age of Myths.swf")
SWF_PATH = _SWF_LOCAL if _SWF_LOCAL.exists() else _SWF_FALLBACK

OUT_VFX_DIR = Path(r"e:\battle cry\btc\public\assets\vfx")
OUT_VECTORS_DIR = Path(r"e:\battle cry\btc\public\assets\vectors")
OUT_VFX_MANIFEST = Path(r"e:\battle cry\btc\public\assets\vfx_manifest.json")
OUT_SIEGE_MANIFEST = Path(r"e:\battle cry\btc\public\assets\siege_anims.json")

SIEGE_PREFIXES = (
    "IDLE_",
    "WALK_",
    "ATTACK_",
    "WALKATTACK_",
    "RELOAD_",
    "WALKRELOAD_",
    "DIE_",
)

SIEGE_MACHINES = {
    "BALISTA",
    "CATAPULT",
    "CANNON",
    "UNDEADCATAPULT",
    "STEAMCHARIOT",
    "PLAGUECANNON",
    "GIANTFLAMER",
    "STEAMBEHEMOTH",
    "AUTOCATAPULT",
    "RUSTYCANNON",
}


def is_siege_clip(short_name: str) -> bool:
    for pref in SIEGE_PREFIXES:
        if short_name.startswith(pref):
            suffix = short_name[len(pref) :]
            if suffix in SIEGE_MACHINES:
                return True
    return False


def sample_frame_indices(total: int, target_count: int, inclusive_end: bool = True) -> list[int]:
    if total <= 1:
        return [0]
    if total <= target_count:
        return list(range(total))
    if inclusive_end:
        return [round(i * (total - 1) / (target_count - 1)) for i in range(target_count)]
    return [min(total - 1, int(i * total / target_count)) for i in range(target_count)]


def main() -> None:
    OUT_VFX_DIR.mkdir(parents=True, exist_ok=True)
    OUT_VECTORS_DIR.mkdir(parents=True, exist_ok=True)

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
                sym_by_name[body[p:end].decode("utf-8", "replace")] = cid
                p = end + 1
        elif t == 0:
            break

    sprite_cache: dict[int, list[dict[int, tuple[int, tuple[float, float, float, float, float, float], float, int]]]] = {}

    def get_sprite(cid: int):
        if cid not in sprite_cache:
            sprite_cache[cid] = parse_sprite_frames_rich(sprites_raw[cid])
        return sprite_cache[cid]

    def render_rich(
        cid: int,
        mat: tuple[float, float, float, float, float, float],
        frame_idx: int,
        alpha: float,
        groups: list[str],
        bbox: list[float],
        defs_out: list[str],
        grad_counter: list[int],
        guard: int = 0,
    ) -> None:
        if guard > 12 or alpha <= 0.01:
            return
        if cid in shapes_raw:
            t, b = shapes_raw[cid]
            (x0, x1, y0, y1), elems = parse_shape_to_svg_elements(t, b, defs_out, grad_counter)
            if not elems:
                return
            a, mb, c, d, tx, ty = mat
            for px, py in ((x0, y0), (x1, y0), (x0, y1), (x1, y1)):
                wx = a * px + c * py + tx
                wy = mb * px + d * py + ty
                bbox[0] = min(bbox[0], wx)
                bbox[1] = max(bbox[1], wx)
                bbox[2] = min(bbox[2], wy)
                bbox[3] = max(bbox[3], wy)
            op = f' opacity="{alpha:.3f}"' if alpha < 0.99 else ""
            groups.append(
                f'<g transform="matrix({a:.4f},{mb:.4f},{c:.4f},{d:.4f},{tx:.2f},{ty:.2f})"{op}>{"".join(elems)}</g>'
            )
        elif cid in sprites_raw:
            frames = get_sprite(cid)
            if not frames:
                return
            fi = frame_idx % len(frames)
            fr = frames[fi]
            for dep in sorted(fr.keys()):
                child_id, child_mat, child_alpha, start_frame = fr[dep]
                child_fi = max(0, frame_idx - start_frame)
                render_rich(
                    child_id,
                    mul_mat(mat, child_mat),
                    child_fi,
                    alpha * child_alpha,
                    groups,
                    bbox,
                    defs_out,
                    grad_counter,
                    guard + 1,
                )

    def export_clip_svgs(
        clip_name: str,
        cid: int,
        out_dir: Path,
        sample_indices: list[int],
        pad: float = 4.0,
    ) -> dict[str, object]:
        out_dir.mkdir(parents=True, exist_ok=True)
        rendered: list[tuple[list[str], list[str], list[float]]] = []
        union_bbox = [1e9, -1e9, 1e9, -1e9]

        for fi in sample_indices:
            groups: list[str] = []
            defs_out: list[str] = []
            grad_counter = [0]
            bbox = [1e9, -1e9, 1e9, -1e9]
            render_rich(cid, (1.0, 0.0, 0.0, 1.0, 0.0, 0.0), fi, 1.0, groups, bbox, defs_out, grad_counter)
            rendered.append((groups, defs_out, bbox))
            if groups and bbox[1] > bbox[0] and bbox[3] > bbox[2]:
                union_bbox[0] = min(union_bbox[0], bbox[0])
                union_bbox[1] = max(union_bbox[1], bbox[1])
                union_bbox[2] = min(union_bbox[2], bbox[2])
                union_bbox[3] = max(union_bbox[3], bbox[3])

        if union_bbox[1] <= union_bbox[0] or union_bbox[3] <= union_bbox[2]:
            union_bbox = [-16.0, 16.0, -16.0, 16.0]

        vx = round(union_bbox[0] - pad, 1)
        vy = round(union_bbox[2] - pad, 1)
        vw = round(max(16.0, union_bbox[1] - union_bbox[0] + pad * 2), 1)
        vh = round(max(16.0, union_bbox[3] - union_bbox[2] + pad * 2), 1)

        # Clamp huge bounding boxes if needed while keeping valid aspect
        for out_idx, (groups, defs_out, _bbox) in enumerate(rendered):
            defs_xml = f'<defs>{"".join(defs_out)}</defs>' if defs_out else ""
            svg = (
                f'<svg xmlns="http://www.w3.org/2000/svg" width="{vw}" height="{vh}" '
                f'viewBox="{vx} {vy} {vw} {vh}">{defs_xml}{"".join(groups)}</svg>'
            )
            (out_dir / f"f{out_idx:03d}.svg").write_text(svg, encoding="utf-8")

        return {"frames": len(rendered), "box": [vx, vy, vw, vh]}

    # 1. Export all 57 FX_* MovieClips
    fx_symbols = sorted(
        (k.split(".")[-1], cid)
        for k, cid in sym_by_name.items()
        if k.startswith("com.battlecry.exported.FX_") and cid in sprites_raw
    )
    vfx_manifest: dict[str, dict[str, object]] = {}
    for fx_name, cid in fx_symbols:
        n_frames = len(get_sprite(cid))
        target = 12 if n_frames >= 100 else 10
        indices = sample_frame_indices(n_frames, target, inclusive_end=True)
        meta = export_clip_svgs(fx_name, cid, OUT_VFX_DIR / fx_name, indices, pad=4.0)
        fps = 16 if len(indices) >= 10 else 12
        vfx_manifest[fx_name] = {
            "frames": meta["frames"],
            "box": meta["box"],
            "fps": fps,
            "swfFrames": n_frames,
        }
        print(f"VFX {fx_name:32s}: {meta['frames']:2d} SVGs (SWF {n_frames:3d}f), box={meta['box']}")

    OUT_VFX_MANIFEST.write_text(json.dumps(vfx_manifest, separators=(",", ":")), encoding="utf-8")
    print(f"Total VFX exported: {len(vfx_manifest)}")

    # 2. Export all 64 Siege (Artillery) animation clips
    siege_symbols = sorted(
        (k.split(".")[-1], cid)
        for k, cid in sym_by_name.items()
        if k.startswith("com.battlecry.exported.") and is_siege_clip(k.split(".")[-1]) and cid in sprites_raw
    )
    siege_manifest: dict[str, dict[str, object]] = {}
    for clip_name, cid in siege_symbols:
        n_frames = len(get_sprite(cid))
        is_die = clip_name.startswith("DIE_")
        target = 8 if is_die else 6
        indices = sample_frame_indices(n_frames, target, inclusive_end=is_die)
        meta = export_clip_svgs(clip_name, cid, OUT_VECTORS_DIR / clip_name, indices, pad=4.0)
        siege_manifest[clip_name] = meta
        print(f"Siege {clip_name:24s}: {meta['frames']:2d} SVGs, box={meta['box']}")

    # 3. Export 3 ANIM_* clips (ANIM_LARVA 15f, ANIM_SKELETON_RAISE 10f, ANIM_SKELETON_WARRIOR_RAISE 10f)
    anim_targets = [
        ("ANIM_LARVA", 15, False),
        ("ANIM_SKELETON_RAISE", 10, True),
        ("ANIM_SKELETON_WARRIOR_RAISE", 10, True),
    ]
    anims_manifest: dict[str, dict[str, object]] = {}
    for anim_name, target_cnt, inc_end in anim_targets:
        cid = sym_by_name.get("com.battlecry.exported." + anim_name)
        if not cid or cid not in sprites_raw:
            print(f"WARN: {anim_name} missing")
            continue
        n_frames = len(get_sprite(cid))
        indices = sample_frame_indices(n_frames, target_cnt, inclusive_end=inc_end)
        meta = export_clip_svgs(anim_name, cid, OUT_VECTORS_DIR / anim_name, indices, pad=4.0)
        anims_manifest[anim_name] = meta
        print(f"Anim  {anim_name:28s}: {meta['frames']:2d} SVGs, box={meta['box']}")

    OUT_SIEGE_MANIFEST.write_text(
        json.dumps({"siege": siege_manifest, "anims": anims_manifest}, separators=(",", ":")),
        encoding="utf-8",
    )
    print(f"Total Siege clips: {len(siege_manifest)}, Total ANIM_ clips: {len(anims_manifest)}")


if __name__ == "__main__":
    main()
