"""Export SWF PvP Rank Badges (20 tiers) and Tournament Skull icons (Silver & Gold) to SVGs."""
from __future__ import annotations

import re
import struct
import sys
import zlib
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from extract_vectors import SWF_PATH, mul_mat, parse_shape_to_svg_elements, parse_sprite_frames

OUT_DIR = Path(r"e:\battle cry\btc\public\assets\ui_vectors")


def _wrap_svg(view_box: str, size: int, groups: list[str], defs_out: list[str]) -> str:
    defs_xml = f'<defs>{"".join(defs_out)}</defs>' if defs_out else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" '
        f'viewBox="{view_box}">{defs_xml}{"".join(groups)}</svg>'
    )


def _tint_gold_hex(hex_str: str) -> str:
    """Apply golden metallic tint matching SWF TournamentPanel PlaceObject3 ColorMatrix."""
    r = int(hex_str[1:3], 16)
    g = int(hex_str[3:5], 16)
    b = int(hex_str[5:7], 16)
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    if lum < 24:
        return hex_str
    nr = min(255, int(lum * 1.15 + 32))
    ng = min(255, int(lum * 0.88 + 12))
    nb = min(255, int(lum * 0.22))
    return f"#{nr:02x}{ng:02x}{nb:02x}"


def _convert_svg_to_gold(svg: str) -> str:
    return re.sub(r"#[0-9a-fA-F]{6}", lambda m: _tint_gold_hex(m.group(0)), svg)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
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
        if t == 0:
            break
        if t in (2, 22, 32, 83):
            cid = struct.unpack_from("<H", body, 0)[0]
            shapes_raw[cid] = (t, body)
        elif t == 39:
            cid = struct.unpack_from("<H", body, 0)[0]
            sprites_raw[cid] = body

    def render_sprite(sprite_cid: int, frame_0idx: int, view_box: str, size: int) -> str:
        frames = parse_sprite_frames(sprites_raw[sprite_cid])
        fr = frames[frame_0idx]
        groups: list[str] = []
        defs_out: list[str] = []
        grad_counter = [0]

        def walk(cid: int, mat: tuple[float, float, float, float, float, float], dg: int = 0) -> None:
            if dg > 8:
                return
            if cid in shapes_raw:
                t, body = shapes_raw[cid]
                _, elems = parse_shape_to_svg_elements(t, body, defs_out, grad_counter)
                a, b, c, d, tx, ty = mat
                groups.append(
                    f'<g transform="matrix({a:.4f},{b:.4f},{c:.4f},{d:.4f},{tx:.2f},{ty:.2f})">{"".join(elems)}</g>'
                )
            elif cid in sprites_raw:
                sf = parse_sprite_frames(sprites_raw[cid])
                if not sf:
                    return
                for dep in sorted(sf[0].keys()):
                    ch_id, ch_mat = sf[0][dep]
                    walk(ch_id, mul_mat(mat, ch_mat), dg + 1)

        for dep in sorted(fr.keys()):
            ch_id, ch_mat = fr[dep]
            walk(ch_id, ch_mat)
        return _wrap_svg(view_box, size, groups, defs_out)

    # Export 20 PvP rank emblems from SWF Sprite 2121 (frames 0..19)
    for idx in range(20):
        svg = render_sprite(2121, idx, "-24 -24 48 48", 96)
        (OUT_DIR / f"rank_{idx + 1}.svg").write_text(svg, encoding="utf-8")

    # Export Silver & Gold Tournament Skulls from SWF Sprite 4564
    silver_svg = render_sprite(4564, 0, "-3 -4 43 37", 86)
    (OUT_DIR / "skull_silver.svg").write_text(silver_svg, encoding="utf-8")
    (OUT_DIR / "skull_gold.svg").write_text(_convert_svg_to_gold(silver_svg), encoding="utf-8")
    print("Exported 20 rank badges (rank_1..20.svg) and 2 skulls (skull_silver/gold.svg).")


if __name__ == "__main__":
    main()
