"""Export SWF flag frame and heraldry layer vectors (fond, symbole1, symbole2) to SVGs."""
from __future__ import annotations

import json
import struct
import sys
import zlib
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from extract_vectors import (
    SWF_PATH,
    mul_mat,
    parse_shape_to_svg_elements,
    parse_sprite_frames,
)

OUT_FLAGS = Path(r"e:\battle cry\btc\public\assets\flags")
VIEW_BOX = "-145 -145 290 290"
VIEW_SIZE = "290"


def _wrap_svg(groups: list[str], defs_out: list[str]) -> str:
    defs_xml = f'<defs>{"".join(defs_out)}</defs>' if defs_out else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{VIEW_SIZE}" height="{VIEW_SIZE}" '
        f'viewBox="{VIEW_BOX}">{defs_xml}{"".join(groups)}</svg>'
    )


def main() -> None:
    for sub in ("frame", "fond", "symbole1", "symbole2"):
        (OUT_FLAGS / sub).mkdir(parents=True, exist_ok=True)

    with SWF_PATH.open("rb") as f:
        f.read(8)
        data = zlib.decompress(f.read())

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
        if t in (2, 22, 32, 83):
            cid = struct.unpack_from("<H", body, 0)[0]
            shapes_raw[cid] = (t, body)
        elif t == 39:
            cid = struct.unpack_from("<H", body, 0)[0]
            sprites_raw[cid] = body
        elif t == 0:
            break

    def render_shape_svg(cid: int, solid_white: bool = False) -> str:
        t, body = shapes_raw[cid]
        defs_out: list[str] = []
        grad_counter = [0]
        _, elems = parse_shape_to_svg_elements(t, body, defs_out, grad_counter)
        if solid_white:
            white_elems = []
            for el in elems:
                if 'fill="none"' in el:
                    continue
                if 'fill="' in el:
                    start = el.index('fill="')
                    end = el.index('"', start + 6)
                    el = el[:start] + 'fill="#ffffff"' + el[end + 1 :]
                white_elems.append(el)
            return _wrap_svg(white_elems, [])
        return _wrap_svg(elems, defs_out)

    def render_sprite_frame_svg(
        sprite_cid: int,
        frame_0idx: int,
        root_mat: tuple[float, float, float, float, float, float],
    ) -> str | None:
        frames = parse_sprite_frames(sprites_raw[sprite_cid])
        if frame_0idx >= len(frames):
            return None
        fr = frames[frame_0idx]
        if not fr:
            return None
        groups: list[str] = []
        defs_out: list[str] = []
        grad_counter = [0]

        def walk(cid: int, mat: tuple[float, float, float, float, float, float], depth_guard: int = 0) -> None:
            if depth_guard > 8:
                return
            if cid in shapes_raw:
                t, body = shapes_raw[cid]
                _, elems = parse_shape_to_svg_elements(t, body, defs_out, grad_counter)
                a, b, c, d, tx, ty = mat
                groups.append(
                    f'<g transform="matrix({a:.4f},{b:.4f},{c:.4f},{d:.4f},{tx:.2f},{ty:.2f})">{"".join(elems)}</g>'
                )
            elif cid in sprites_raw:
                sub_frames = parse_sprite_frames(sprites_raw[cid])
                if not sub_frames:
                    return
                for dep in sorted(sub_frames[0].keys()):
                    ch_id, ch_mat = sub_frames[0][dep]
                    walk(ch_id, mul_mat(mat, ch_mat), depth_guard + 1)

        for dep in sorted(fr.keys()):
            ch_id, ch_mat = fr[dep]
            walk(ch_id, mul_mat(root_mat, ch_mat))

        if not groups:
            return None
        return _wrap_svg(groups, defs_out)

    # 1-3: Frame parts from flagView (2463)
    (OUT_FLAGS / "frame" / "back.svg").write_text(render_shape_svg(2375), encoding="utf-8")
    (OUT_FLAGS / "frame" / "mask.svg").write_text(render_shape_svg(2376, solid_white=True), encoding="utf-8")
    (OUT_FLAGS / "frame" / "overlay.svg").write_text(render_shape_svg(2462), encoding="utf-8")

    # 4-6: Fond (2399, f003..f024), Symbole2 (2422, f003..f024), Symbole1 (2461, f003..f039)
    specs = [
        ("fond", 2399, range(2, 24), (0.9, 0.0, 0.0, 0.9, -0.1, -1.3)),
        ("symbole2", 2422, range(2, 24), (0.9, 0.0, 0.0, 0.9, -0.1, 0.5)),
        ("symbole1", 2461, range(2, 39), (0.9, 0.0, 0.0, 0.9, -0.1, 0.5)),
    ]

    manifest: dict[str, list[int]] = {}
    for folder, sprite_cid, frame_range, mat in specs:
        exported_as3: list[int] = []
        for idx0 in frame_range:
            svg = render_sprite_frame_svg(sprite_cid, idx0, mat)
            if not svg:
                raise RuntimeError(f"Empty SVG for {folder} sprite {sprite_cid} frame_0idx={idx0}")
            as3_frame = idx0 + 1
            (OUT_FLAGS / folder / f"f{as3_frame:03d}.svg").write_text(svg, encoding="utf-8")
            exported_as3.append(as3_frame)
        manifest[folder] = exported_as3
        print(f"Exported {folder}: {len(exported_as3)} SVGs (AS3 frames {exported_as3[0]}..{exported_as3[-1]})")

    (OUT_FLAGS / "flag_manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    total_svgs = 3 + sum(len(v) for v in manifest.values())
    print(f"Total flag SVGs written: {total_svgs}")


if __name__ == "__main__":
    main()
