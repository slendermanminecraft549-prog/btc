"""Extract 48 stage portraits manifest, 48 story SVGs, and 5 EndAct assets from Battle Cry Age of Myths.swf."""
from __future__ import annotations

import json
import struct
import sys
import zlib
from pathlib import Path

from PIL import Image

SCRIPTS_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPTS_DIR))
from extract_vectors import (  # type: ignore
    BitReader,
    mul_mat,
    parse_shape_to_svg_elements,
    parse_sprite_frames,
)

_SWF_LOCAL = Path(r"e:\battle cry\btc\game gốc\Battle Cry Age of Myths.swf")
_SWF_MAIN = Path(r"E:\battle cry\Battle Cry Age of Myths.swf")
SWF_PATH = _SWF_MAIN if _SWF_MAIN.exists() else _SWF_LOCAL

OUT_BITMAPS = Path(r"e:\battle cry\btc\public\assets\bitmaps")
OUT_STORY = Path(r"e:\battle cry\btc\public\assets\story")
OUT_PORTRAITS_JSON = Path(r"e:\battle cry\btc\src\data\campaignPortraits.json")


def find_bitmap_fills(tag: int, body: bytes) -> list[int]:
    br = BitReader(body, 2)
    br.read_rect()
    if tag == 83:
        br.read_rect()
        br.read_u8()
    has_alpha = tag in (32, 83)
    cnt = br.read_u8()
    if cnt == 0xFF and tag != 2:
        cnt = br.read_u16()
    bmps: list[int] = []
    for _ in range(cnt):
        ft = br.read_u8()
        if ft == 0x00:
            for _ in range(4 if has_alpha else 3):
                br.read_u8()
        elif ft in (0x10, 0x12, 0x13):
            br.read_matrix()
            br.align()
            ns = br.read_u8() & 0x0F
            for _ in range(ns):
                br.read_u8()
                for _ in range(4 if has_alpha else 3):
                    br.read_u8()
            if ft == 0x13:
                br.read_s16()
        elif ft in (0x40, 0x41, 0x42, 0x43):
            bid = br.read_u16()
            br.read_matrix()
            if bid != 0xFFFF:
                bmps.append(bid)
    return bmps


def load_swf_tags() -> tuple[dict[int, tuple[int, bytes]], dict[int, bytes]]:
    with SWF_PATH.open("rb") as f:
        sig = f.read(3)
        f.read(5)
        raw = f.read()
    data = zlib.decompress(raw) if sig == b"CWS" else raw
    nbits = data[0] >> 3
    pos = (5 + nbits * 4 + 7) // 8 + 4
    shapes_raw: dict[int, tuple[int, bytes]] = {}
    sprites_raw: dict[int, bytes] = {}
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
            cid = struct.unpack_from("<H", body, 0)[0]
            shapes_raw[cid] = (t, body)
        elif t == 39:
            cid = struct.unpack_from("<H", body, 0)[0]
            sprites_raw[cid] = body
    return shapes_raw, sprites_raw


def main() -> None:
    OUT_STORY.mkdir(parents=True, exist_ok=True)
    shapes_raw, sprites_raw = load_swf_tags()
    bmp_files = {
        int(p.stem.split("_")[1]): p.name
        for p in OUT_BITMAPS.glob("bmp_*.*")
        if p.stem.split("_")[1].isdigit()
    }

    # 1. Extract 48 stage portraits mapping from Sprite 4246
    frames_4246 = parse_sprite_frames(sprites_raw[4246])
    assert len(frames_4246) == 48, f"Expected 48 portrait frames, got {len(frames_4246)}"
    portraits: dict[str, str] = {}
    for idx, fr in enumerate(frames_4246, start=1):
        bmps: list[int] = []
        for _dep, (cid, _mat) in sorted(fr.items()):
            if cid in shapes_raw:
                bmps.extend(find_bitmap_fills(*shapes_raw[cid]))
        assert bmps and bmps[0] in bmp_files, f"Missing portrait bitmap for frame {idx}: {bmps}"
        portraits[str(idx)] = f"assets/bitmaps/{bmp_files[bmps[0]]}"

    OUT_PORTRAITS_JSON.write_text(json.dumps(portraits, indent=2), encoding="utf-8")
    print(f"Wrote 48 stage portrait mappings to {OUT_PORTRAITS_JSON}")

    # 2. Render 48 Story illustrations from Sprite 3546 -> public/assets/story/story_01..48.svg
    sprite_cache: dict[int, list[dict[int, tuple[int, tuple[float, float, float, float, float, float]]]]] = {}

    def get_sprite(cid: int):
        if cid not in sprite_cache:
            sprite_cache[cid] = parse_sprite_frames(sprites_raw[cid])
        return sprite_cache[cid]

    def build_svg_renderer(skip_shape_ids: set[int] | None = None):
        defs_out: list[str] = []
        grad_counter = [0]
        defined_shapes: set[int] = set()
        shape_bounds: dict[int, tuple[float, float, float, float]] = {}

        def ensure_shape_def(cid: int) -> tuple[float, float, float, float]:
            if cid in shape_bounds:
                return shape_bounds[cid]
            t, b = shapes_raw[cid]
            bounds, elems = parse_shape_to_svg_elements(t, b, defs_out, grad_counter)
            shape_bounds[cid] = bounds
            if elems and cid not in defined_shapes:
                defined_shapes.add(cid)
                defs_out.append(f'<g id="sh_{cid}">{"".join(elems)}</g>')
            return bounds

        def render_char(
            cid: int,
            mat: tuple[float, float, float, float, float, float],
            frame_idx: int,
            out_groups: list[str],
            bbox: list[float],
            depth_guard: int = 0,
        ) -> None:
            if depth_guard > 10:
                return
            if cid in shapes_raw:
                if skip_shape_ids and cid in skip_shape_ids:
                    return
                x0, x1, y0, y1 = ensure_shape_def(cid)
                if cid not in defined_shapes:
                    return
                a, b_m, c, d, tx, ty = mat
                for px, py in ((x0, y0), (x1, y0), (x0, y1), (x1, y1)):
                    wx = a * px + c * py + tx
                    wy = b_m * px + d * py + ty
                    bbox[0] = min(bbox[0], wx)
                    bbox[1] = max(bbox[1], wx)
                    bbox[2] = min(bbox[2], wy)
                    bbox[3] = max(bbox[3], wy)
                out_groups.append(
                    f'<use href="#sh_{cid}" transform="matrix({a:.4f},{b_m:.4f},{c:.4f},{d:.4f},{tx:.2f},{ty:.2f})"/>'
                )
            elif cid in sprites_raw:
                frames = get_sprite(cid)
                if not frames:
                    return
                fr = frames[min(frame_idx, len(frames) - 1)]
                for dep in sorted(fr.keys()):
                    child_id, child_mat = fr[dep]
                    render_char(child_id, mul_mat(mat, child_mat), 0, out_groups, bbox, depth_guard + 1)

        return defs_out, render_char

    story_frames = get_sprite(3546)
    assert len(story_frames) == 48, f"Expected 48 story frames, got {len(story_frames)}"
    for fidx in range(48):
        defs_out, render_char = build_svg_renderer()
        groups: list[str] = []
        bbox = [1e9, -1e9, 1e9, -1e9]
        render_char(3546, (1.0, 0.0, 0.0, 1.0, 0.0, 0.0), fidx, groups, bbox)
        assert groups and bbox[1] > bbox[0] and bbox[3] > bbox[2], f"Empty story frame {fidx + 1}"
        # Crop cleanly to the visible story canvas inside STORY_SCREEN (around 0..762 x 0..376)
        vx = max(-20.0, bbox[0])
        vy = max(-20.0, bbox[2])
        vw = min(800.0, bbox[1]) - vx
        vh = min(460.0, bbox[3]) - vy
        if vw < 100 or vh < 100:
            vx, vy, vw, vh = bbox[0], bbox[2], bbox[1] - bbox[0], bbox[3] - bbox[2]
        defs_xml = f"<defs>{''.join(defs_out)}</defs>" if defs_out else ""
        svg = (
            f'<svg xmlns="http://www.w3.org/2000/svg" width="{vw:.1f}" height="{vh:.1f}" '
            f'viewBox="{vx:.1f} {vy:.1f} {vw:.1f} {vh:.1f}">{defs_xml}{"".join(groups)}</svg>'
        )
        (OUT_STORY / f"story_{fidx + 1:02d}.svg").write_text(svg, encoding="utf-8")

    print(f"Exported 48 story SVGs to {OUT_STORY}")

    # 3. Export 5 EndAct panels (800x600 composited artwork + authentic EndAct frame bmp_4399.png)
    frame_overlay = Image.open(OUT_BITMAPS / "bmp_4399.png").convert("RGBA")

    endact_bmp_layers: dict[int, tuple[str, tuple[int, int]]] = {
        1: ("bmp_4397.jpg", (-9, -6)),
        2: ("bmp_4407.jpg", (0, 0)),
        3: ("bmp_4412.jpg", (0, 10)),
    }
    for fnum, (bmp_name, (ox, oy)) in endact_bmp_layers.items():
        canvas = Image.new("RGBA", (800, 600), (18, 12, 10, 255))
        art = Image.open(OUT_BITMAPS / bmp_name).convert("RGBA")
        canvas.paste(art, (ox, oy))
        canvas.alpha_composite(frame_overlay)
        canvas.save(OUT_STORY / f"endact_{fnum}.png", "PNG")

    # EndAct frame 4 (Ashes of Berhyte): export vector scene from EndActMC frame 4 (skip shape 4400)
    defs4, render4 = build_svg_renderer(skip_shape_ids={4400})
    groups4: list[str] = []
    bbox4 = [1e9, -1e9, 1e9, -1e9]
    render4(4424, (1.0, 0.0, 0.0, 1.0, 0.0, 0.0), 3, groups4, bbox4)
    defs_xml4 = f"<defs>{''.join(defs4)}</defs>" if defs4 else ""
    svg4 = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">'
        f'<rect width="800" height="600" fill="#18110f"/>{defs_xml4}{"".join(groups4)}</svg>'
    )
    (OUT_STORY / "endact_4_vec.svg").write_text(svg4, encoding="utf-8")
    # Also save endact_5.png (Age of Myths finale uses title artwork + EndAct overlay)
    bg_myth = Image.open(OUT_BITMAPS / "bmp_3668.jpg").convert("RGBA").resize((460, 600))
    canvas5 = Image.new("RGBA", (800, 600), (18, 12, 10, 255))
    canvas5.paste(bg_myth, (0, 0))
    canvas5.alpha_composite(frame_overlay)
    canvas5.save(OUT_STORY / "endact_5.png", "PNG")
    # Save endact_frame.png (overlay for endact_4_vec.svg)
    frame_overlay.save(OUT_STORY / "endact_frame.png", "PNG")
    print("Exported 5 EndAct illustrations to", OUT_STORY)


if __name__ == "__main__":
    main()
