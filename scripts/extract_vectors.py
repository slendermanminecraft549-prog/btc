"""Export Flash vector sprites (DefineShape + DefineSprite) from SWF to crisp SVGs."""
from __future__ import annotations

import json
import math
import struct
import zlib
from pathlib import Path

_SWF_LOCAL = Path(r"e:\battle cry\btc\game gốc\Battle Cry Age of Myths.swf")
_SWF_FALLBACK = Path(r"e:\battle cry\btc\Battle Cry Age of Myths.swf")
SWF_PATH = _SWF_LOCAL if _SWF_LOCAL.exists() else _SWF_FALLBACK
OUT_VECTORS = Path(r"e:\battle cry\btc\public\assets\vectors")


def _fmt(twips: int) -> str:
    s = f"{twips / 20.0:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("", "-0") else s


class BitReader:
    def __init__(self, data: bytes, pos: int = 0) -> None:
        self.data = data
        self.byte_pos = pos
        self.bit_pos = 0

    def align(self) -> None:
        if self.bit_pos:
            self.byte_pos += 1
            self.bit_pos = 0

    def read_ub(self, n: int) -> int:
        val = 0
        for _ in range(n):
            b = self.data[self.byte_pos]
            bit = (b >> (7 - self.bit_pos)) & 1
            val = (val << 1) | bit
            self.bit_pos += 1
            if self.bit_pos == 8:
                self.bit_pos = 0
                self.byte_pos += 1
        return val

    def read_sb(self, n: int) -> int:
        if n == 0:
            return 0
        val = self.read_ub(n)
        if val & (1 << (n - 1)):
            val -= 1 << n
        return val

    def read_fb(self, n: int) -> float:
        return self.read_sb(n) / 65536.0

    def read_u8(self) -> int:
        self.align()
        v = self.data[self.byte_pos]
        self.byte_pos += 1
        return v

    def read_u16(self) -> int:
        self.align()
        v = struct.unpack_from("<H", self.data, self.byte_pos)[0]
        self.byte_pos += 2
        return v

    def read_s16(self) -> int:
        self.align()
        v = struct.unpack_from("<h", self.data, self.byte_pos)[0]
        self.byte_pos += 2
        return v

    def read_rect(self) -> tuple[float, float, float, float]:
        self.align()
        nb = self.read_ub(5)
        xmin = self.read_sb(nb) / 20.0
        xmax = self.read_sb(nb) / 20.0
        ymin = self.read_sb(nb) / 20.0
        ymax = self.read_sb(nb) / 20.0
        self.align()
        return (xmin, xmax, ymin, ymax)

    def read_matrix(self) -> tuple[float, float, float, float, float, float]:
        self.align()
        a = d = 1.0
        b = c = 0.0
        if self.read_ub(1):
            nb = self.read_ub(5)
            a = self.read_fb(nb)
            d = self.read_fb(nb)
        if self.read_ub(1):
            nb = self.read_ub(5)
            b = self.read_fb(nb)
            c = self.read_fb(nb)
        nb = self.read_ub(5)
        tx = self.read_sb(nb) / 20.0
        ty = self.read_sb(nb) / 20.0
        self.align()
        return (a, b, c, d, tx, ty)


def _read_rgba_tuple(br: BitReader, has_alpha: bool) -> tuple[str, float]:
    r = br.read_u8()
    g = br.read_u8()
    b = br.read_u8()
    a = br.read_u8() / 255.0 if has_alpha else 1.0
    return f"#{r:02x}{g:02x}{b:02x}", a


def read_rgba(br: BitReader, has_alpha: bool) -> str:
    hex_col, a = _read_rgba_tuple(br, has_alpha)
    if a >= 0.999:
        return hex_col
    r = int(hex_col[1:3], 16)
    g = int(hex_col[3:5], 16)
    b = int(hex_col[5:7], 16)
    return f"rgba({r},{g},{b},{a:.3f})"


def _build_gradient_def(
    ft: int,
    mat: tuple[float, float, float, float, float, float],
    stops: list[tuple[int, str, float]],
    focal: float,
    gid: str,
) -> str:
    a, b, c, d, tx, ty = mat
    stop_xml = "".join(
        f'<stop offset="{ratio / 255.0 * 100:.1f}%" stop-color="{col}"'
        + (f' stop-opacity="{alpha:.3f}"' if alpha < 0.999 else "")
        + "/>"
        for ratio, col, alpha in stops
    )
    gt = f'gradientUnits="userSpaceOnUse" gradientTransform="matrix({a:.5f},{b:.5f},{c:.5f},{d:.5f},{tx:.2f},{ty:.2f})"'
    if ft == 0x10:
        return f'<linearGradient id="{gid}" x1="-819.2" y1="0" x2="819.2" y2="0" {gt}>{stop_xml}</linearGradient>'
    fx_attr = f' fx="{max(-0.95, min(0.95, focal)) * 819.2:.2f}" fy="0"' if ft == 0x13 else ""
    return f'<radialGradient id="{gid}" cx="0" cy="0" r="819.2"{fx_attr} {gt}>{stop_xml}</radialGradient>'


def read_fill_styles(
    br: BitReader,
    tag: int,
    defs_out: list[str] | None = None,
    grad_counter: list[int] | None = None,
) -> list[str]:
    has_alpha = tag in (32, 83)
    cnt = br.read_u8()
    if cnt == 0xFF and tag != 2:
        cnt = br.read_u16()
    fills: list[str] = []
    for _ in range(cnt):
        ft = br.read_u8()
        if ft == 0x00:
            fills.append(read_rgba(br, has_alpha))
        elif ft in (0x10, 0x12, 0x13):
            mat = br.read_matrix()
            br.align()
            flags = br.read_u8()
            num_stops = flags & 0x0F
            stops: list[tuple[int, str, float]] = []
            for _s in range(num_stops):
                ratio = br.read_u8()
                hex_col, alpha = _read_rgba_tuple(br, has_alpha)
                stops.append((ratio, hex_col, alpha))
            focal = br.read_s16() / 256.0 if ft == 0x13 else 0.0
            if defs_out is not None and grad_counter is not None and stops:
                gid = f"g{grad_counter[0]}"
                grad_counter[0] += 1
                defs_out.append(_build_gradient_def(ft, mat, stops, focal, gid))
                fills.append(f"url(#{gid})")
            else:
                fills.append(stops[len(stops) // 2][1] if stops else "#888888")
        elif ft in (0x40, 0x41, 0x42, 0x43):
            br.read_u16()  # bitmap id
            br.read_matrix()
            fills.append("#777777")
        else:
            fills.append("#888888")
    return fills


def read_line_styles(br: BitReader, tag: int) -> list[tuple[float, str]]:
    has_alpha = tag in (32, 83)
    cnt = br.read_u8()
    if cnt == 0xFF and tag != 2:
        cnt = br.read_u16()
    lines: list[tuple[float, str]] = []
    for _ in range(cnt):
        width = max(0.6, br.read_u16() / 20.0)
        if tag == 83:
            _sc = br.read_ub(2)
            js = br.read_ub(2)
            has_fill = br.read_ub(1)
            br.read_ub(5)
            br.read_ub(6)
            if js == 2:
                br.read_u16()
            if has_fill:
                sub_fills = read_fill_styles_single(br, tag)
                lines.append((width, sub_fills))
            else:
                lines.append((width, read_rgba(br, True)))
        else:
            lines.append((width, read_rgba(br, has_alpha)))
    return lines


def read_fill_styles_single(br: BitReader, tag: int) -> str:
    ft = br.read_u8()
    if ft == 0x00:
        return read_rgba(br, True)
    if ft in (0x10, 0x12, 0x13):
        br.read_matrix()
        br.align()
        num_stops = br.read_u8() & 0x0F
        cols = []
        for _ in range(num_stops):
            br.read_u8()
            cols.append(read_rgba(br, True))
        if ft == 0x13:
            br.read_u16()
        return cols[0] if cols else "#222222"
    if ft in (0x40, 0x41, 0x42, 0x43):
        br.read_u16()
        br.read_matrix()
    return "#222222"


def parse_shape_to_svg_elements(
    tag: int,
    body: bytes,
    defs_out: list[str] | None = None,
    grad_counter: list[int] | None = None,
) -> tuple[tuple[float, float, float, float], list[str]]:
    br = BitReader(body, 2)
    bounds = br.read_rect()
    if tag == 83:
        br.read_rect()  # edgeBounds
        br.read_u8()  # flags

    fills = read_fill_styles(br, tag, defs_out, grad_counter)
    lines = read_line_styles(br, tag)
    br.align()
    n_fill_bits = br.read_ub(4)
    n_line_bits = br.read_ub(4)

    cur_x = cur_y = 0
    fill0 = fill1 = line_style = 0
    fill_edges: dict[int, list[tuple[tuple[int, int], tuple[int, int], tuple[int, int] | None]]] = {}
    stroke_cmds: dict[int, list[str]] = {}
    svg_elems: list[str] = []

    def flush_group() -> None:
        nonlocal fill_edges, stroke_cmds
        for f_idx, segs in fill_edges.items():
            if f_idx <= 0 or f_idx > len(fills):
                continue
            color = fills[f_idx - 1]
            # Stitch directed segments by exact SWF integer twips into closed SVG subpaths
            adj: dict[tuple[int, int], list[int]] = {}
            for i, (p0, p1, ctrl) in enumerate(segs):
                if p0 == p1 and ctrl is None:
                    continue
                adj.setdefault(p0, []).append(i)
            used = [False] * len(segs)
            parts: list[str] = []
            for i in range(len(segs)):
                if used[i]:
                    continue
                p0, p1, ctrl = segs[i]
                if p0 == p1 and ctrl is None:
                    used[i] = True
                    continue
                used[i] = True
                parts.append(f"M{_fmt(p0[0])},{_fmt(p0[1])}")
                if ctrl is not None:
                    parts.append(f"Q{_fmt(ctrl[0])},{_fmt(ctrl[1])} {_fmt(p1[0])},{_fmt(p1[1])}")
                else:
                    parts.append(f"L{_fmt(p1[0])},{_fmt(p1[1])}")
                start_pt = p0
                cur_end = p1
                while cur_end != start_pt:
                    cand = adj.get(cur_end)
                    nxt = None
                    if cand:
                        while cand:
                            idx = cand.pop()
                            if not used[idx]:
                                nxt = idx
                                break
                    if nxt is None:
                        break
                    used[nxt] = True
                    _, np1, nctrl = segs[nxt]
                    if nctrl is not None:
                        parts.append(f"Q{_fmt(nctrl[0])},{_fmt(nctrl[1])} {_fmt(np1[0])},{_fmt(np1[1])}")
                    else:
                        parts.append(f"L{_fmt(np1[0])},{_fmt(np1[1])}")
                    cur_end = np1
                parts.append("Z")
            if parts:
                svg_elems.append(f'<path d="{" ".join(parts)}" fill="{color}" fill-rule="evenodd"/>')

        for l_idx, cmds in stroke_cmds.items():
            if l_idx <= 0 or l_idx > len(lines):
                continue
            lw, lcol = lines[l_idx - 1]
            svg_elems.append(
                f'<path d="{" ".join(cmds)}" fill="none" stroke="{lcol}" stroke-width="{lw:.2f}" stroke-linecap="round" stroke-linejoin="round"/>'
            )
        fill_edges = {}
        stroke_cmds = {}

    while br.byte_pos < len(body):
        type_flag = br.read_ub(1)
        if type_flag == 0:
            flags = br.read_ub(5)
            if flags == 0:
                break
            if flags & 0x01:
                mb = br.read_ub(5)
                cur_x = br.read_sb(mb)
                cur_y = br.read_sb(mb)
            if flags & 0x02:
                fill0 = br.read_ub(n_fill_bits)
            if flags & 0x04:
                fill1 = br.read_ub(n_fill_bits)
            if flags & 0x08:
                line_style = br.read_ub(n_line_bits)
            if flags & 0x10:
                flush_group()
                fills = read_fill_styles(br, tag, defs_out, grad_counter)
                lines = read_line_styles(br, tag)
                br.align()
                n_fill_bits = br.read_ub(4)
                n_line_bits = br.read_ub(4)
        else:
            straight = br.read_ub(1)
            nb = br.read_ub(4) + 2
            p0 = (cur_x, cur_y)
            ctrl: tuple[int, int] | None = None
            if straight:
                gen = br.read_ub(1)
                if gen:
                    dx = br.read_sb(nb)
                    dy = br.read_sb(nb)
                else:
                    vert = br.read_ub(1)
                    if vert:
                        dx, dy = 0, br.read_sb(nb)
                    else:
                        dx, dy = br.read_sb(nb), 0
                p1 = (cur_x + dx, cur_y + dy)
            else:
                cdx = br.read_sb(nb)
                cdy = br.read_sb(nb)
                adx = br.read_sb(nb)
                ady = br.read_sb(nb)
                ctrl = (cur_x + cdx, cur_y + cdy)
                p1 = (ctrl[0] + adx, ctrl[1] + ady)
            cur_x, cur_y = p1

            if fill1 > 0:
                fill_edges.setdefault(fill1, []).append((p0, p1, ctrl))
            if fill0 > 0:
                fill_edges.setdefault(fill0, []).append((p1, p0, ctrl))
            if line_style > 0:
                if ctrl is not None:
                    stroke_cmds.setdefault(line_style, []).append(
                        f"M{_fmt(p0[0])},{_fmt(p0[1])} Q{_fmt(ctrl[0])},{_fmt(ctrl[1])} {_fmt(p1[0])},{_fmt(p1[1])}"
                    )
                else:
                    stroke_cmds.setdefault(line_style, []).append(
                        f"M{_fmt(p0[0])},{_fmt(p0[1])} L{_fmt(p1[0])},{_fmt(p1[1])}"
                    )

    flush_group()
    return bounds, svg_elems


def read_cxform_alpha(br: BitReader) -> float:
    br.align()
    has_add = br.read_ub(1)
    has_mul = br.read_ub(1)
    nb = br.read_ub(4)
    a_mul = 256.0
    a_add = 0.0
    if has_mul:
        for i in range(4):
            val = br.read_sb(nb)
            if i == 3:
                a_mul = float(val)
    if has_add:
        for i in range(4):
            val = br.read_sb(nb)
            if i == 3:
                a_add = float(val)
    br.align()
    return max(0.0, min(1.0, (a_mul / 256.0) + (a_add / 255.0)))


def parse_sprite_frames_rich(
    body: bytes,
) -> list[dict[int, tuple[int, tuple[float, float, float, float, float, float], float, int]]]:
    """Return frames; each frame is depth -> (char_id, matrix, alpha_mult, start_frame)."""
    pos = 4  # skip charId(2) + frameCount(2)
    frames: list[dict[int, tuple[int, tuple[float, float, float, float, float, float], float, int]]] = []
    display: dict[int, tuple[int, tuple[float, float, float, float, float, float], float, int]] = {}
    fi = 0

    while pos + 2 <= len(body):
        h = struct.unpack_from("<H", body, pos)[0]
        pos += 2
        t, l = h >> 6, h & 0x3F
        if l == 0x3F:
            l = struct.unpack_from("<I", body, pos)[0]
            pos += 4
        tb = body[pos : pos + l]
        pos += l
        if t == 1:  # ShowFrame
            frames.append(dict(display))
            fi += 1
        elif t in (26, 70):  # PlaceObject2 / PlaceObject3
            flags = tb[0]
            p = 2 if t == 70 else 1
            depth = struct.unpack_from("<H", tb, p)[0]
            p += 2
            if t == 70 and (tb[1] & 0x08):
                end = tb.index(b"\x00", p)
                p = end + 1
            has_move = bool(flags & 0x01)
            has_char = bool(flags & 0x02)
            has_mat = bool(flags & 0x04)
            has_cx = bool(flags & 0x08)
            prev_cid, prev_mat, prev_alpha, prev_start = display.get(
                depth, (0, (1.0, 0.0, 0.0, 1.0, 0.0, 0.0), 1.0, fi)
            )
            cid = prev_cid
            mat = prev_mat if has_move else (1.0, 0.0, 0.0, 1.0, 0.0, 0.0)
            alpha = prev_alpha if has_move else 1.0
            start_frame = prev_start if has_move else fi
            if has_char:
                new_cid = struct.unpack_from("<H", tb, p)[0]
                p += 2
                if not has_move or new_cid != prev_cid:
                    start_frame = fi
                cid = new_cid
            if has_mat:
                br = BitReader(tb, p)
                mat = br.read_matrix()
                p = br.byte_pos
            if has_cx and p < len(tb):
                br = BitReader(tb, p)
                alpha = read_cxform_alpha(br)
                p = br.byte_pos
            if cid:
                display[depth] = (cid, mat, alpha, start_frame)
        elif t == 28:  # RemoveObject2
            depth = struct.unpack_from("<H", tb, 0)[0]
            display.pop(depth, None)
        elif t == 0:
            break
    return frames


def parse_sprite_frames(body: bytes) -> list[dict[int, tuple[int, tuple[float, float, float, float, float, float]]]]:
    """Return list of frames; each frame is depth -> (char_id, matrix)."""
    rich = parse_sprite_frames_rich(body)
    return [{dep: (cid, mat) for dep, (cid, mat, _alpha, _sf) in fr.items()} for fr in rich]


def parse_sprite_frame_glows(body: bytes) -> dict[int, tuple[str, float, float]]:
    """Return frame_idx -> (hex_color, blur_x, strength) from PlaceObject3 GlowFilter."""
    pos = 4
    fi = 0
    glows: dict[int, tuple[str, float, float]] = {}
    depth_glow: dict[int, tuple[str, float, float]] = {}
    while pos + 2 <= len(body):
        h = struct.unpack_from("<H", body, pos)[0]
        pos += 2
        t, l = h >> 6, h & 0x3F
        if l == 0x3F:
            l = struct.unpack_from("<I", body, pos)[0]
            pos += 4
        tb = body[pos : pos + l]
        pos += l
        if t == 1:
            if depth_glow:
                first_dep = min(depth_glow)
                glows[fi] = depth_glow[first_dep]
            fi += 1
        elif t == 28:
            dep = struct.unpack_from("<H", tb, 0)[0]
            depth_glow.pop(dep, None)
        elif t == 70:
            fl, fl2 = tb[0], tb[1]
            off = 2
            dep = struct.unpack_from("<H", tb, off)[0]
            off += 2
            if fl2 & 0x08:
                off = tb.index(b"\x00", off) + 1
            if fl & 0x02:
                off += 2
            if fl & 0x04:
                br = BitReader(tb, off)
                br.read_matrix()
                off = br.byte_pos
            if fl & 0x08:
                br = BitReader(tb, off)
                has_add = br.read_ub(1)
                has_mul = br.read_ub(1)
                nb = br.read_ub(4)
                if has_mul:
                    for _ in range(4):
                        br.read_sb(nb)
                if has_add:
                    for _ in range(4):
                        br.read_sb(nb)
                br.align()
                off = br.byte_pos
            if fl & 0x10:
                off += 2
            if fl & 0x20:
                off = tb.index(b"\x00", off) + 1
            if fl & 0x40:
                off += 2
            if (fl2 & 0x01) and off < len(tb):
                cnt = tb[off]
                off += 1
                found = None
                for _ in range(cnt):
                    if off >= len(tb):
                        break
                    fid = tb[off]
                    off += 1
                    if fid == 2 and off + 15 <= len(tb):
                        r, g, b = tb[off], tb[off + 1], tb[off + 2]
                        bx = struct.unpack_from("<I", tb, off + 4)[0] / 65536.0
                        st = struct.unpack_from("<H", tb, off + 12)[0] / 256.0
                        off += 15
                        found = (f"#{r:02x}{g:02x}{b:02x}", bx, st)
                        break
                    break
                if found:
                    depth_glow[dep] = found
            elif not (fl & 0x01):
                depth_glow.pop(dep, None)
        elif t == 0:
            break
    return glows


def mul_mat(
    m1: tuple[float, float, float, float, float, float],
    m2: tuple[float, float, float, float, float, float],
) -> tuple[float, float, float, float, float, float]:
    a1, b1, c1, d1, tx1, ty1 = m1
    a2, b2, c2, d2, tx2, ty2 = m2
    return (
        a1 * a2 + c1 * b2,
        b1 * a2 + d1 * b2,
        a1 * c2 + c1 * d2,
        b1 * c2 + d1 * d2,
        a1 * tx2 + c1 * ty2 + tx1,
        b1 * tx2 + d1 * ty2 + ty1,
    )


def main() -> None:
    OUT_VECTORS.mkdir(parents=True, exist_ok=True)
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
            cid = struct.unpack_from("<H", body, 0)[0]
            shapes_raw[cid] = (t, body)
        elif t == 39:
            cid = struct.unpack_from("<H", body, 0)[0]
            sprites_raw[cid] = body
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

    shape_cache: dict[int, tuple[tuple[float, float, float, float], list[str]]] = {}
    sprite_cache: dict[int, list[dict[int, tuple[int, tuple[float, float, float, float, float, float]]]]] = {}

    def get_shape(cid: int, defs_out: list[str] | None = None, grad_counter: list[int] | None = None):
        if defs_out is None and cid in shape_cache:
            return shape_cache[cid]
        t, b = shapes_raw[cid]
        res = parse_shape_to_svg_elements(t, b, defs_out, grad_counter)
        if defs_out is None:
            shape_cache[cid] = res
        return res

    def get_sprite(cid: int):
        if cid not in sprite_cache:
            sprite_cache[cid] = parse_sprite_frames(sprites_raw[cid])
        return sprite_cache[cid]

    def render_char(
        cid: int,
        mat: tuple[float, float, float, float, float, float],
        frame_idx: int,
        out_groups: list[str],
        bbox: list[float],
        defs_out: list[str],
        grad_counter: list[int],
        depth_guard: int = 0,
    ) -> None:
        if depth_guard > 8:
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
            out_groups.append(
                f'<g transform="matrix({a:.4f},{b:.4f},{c:.4f},{d:.4f},{tx:.2f},{ty:.2f})">{"".join(elems)}</g>'
            )
        elif cid in sprites_raw:
            frames = get_sprite(cid)
            if not frames:
                return
            fr = frames[min(frame_idx, len(frames) - 1)]
            for dep in sorted(fr.keys()):
                child_id, child_mat = fr[dep]
                render_char(child_id, mul_mat(mat, child_mat), 0, out_groups, bbox, defs_out, grad_counter, depth_guard + 1)

    targets = [
        ("ASSET_BODY", "com.battlecry.exported.ASSET_BODY", list(range(0, 20))),
        ("ASSET_HEAD", "com.battlecry.exported.ASSET_HEAD", list(range(0, 20))),
        ("ASSET_LEGS01", "com.battlecry.exported.ASSET_LEGS01", list(range(0, 20))),
        ("ASSET_ARMS01", "com.battlecry.exported.ASSET_ARMS01", list(range(0, 20))),
        ("ASSET_ARMOR_BODY", "com.battlecry.exported.ASSET_ARMOR_BODY", list(range(0, 25))),
        ("ASSET_ARMOR_HEAD", "com.battlecry.exported.ASSET_ARMOR_HEAD", list(range(0, 25))),
        ("ASSET_WEAPON", "com.battlecry.exported.ASSET_WEAPON", list(range(0, 65))),
        ("ASSET_SHIELD", "com.battlecry.exported.ASSET_SHIELD", list(range(0, 25))),
        ("ASSET_HORSE_BODY", "com.battlecry.exported.ASSET_HORSE_BODY", [0, 1, 2, 3, 4]),
        ("ASSET_HORSE_HEAD", "com.battlecry.exported.ASSET_HORSE_HEAD", [0, 1, 2, 3, 4]),
        ("IDLE_CATAPULT", "com.battlecry.exported.IDLE_CATAPULT", [0]),
        ("IDLE_AUTOCATAPULT", "com.battlecry.exported.IDLE_AUTOCATAPULT", [0]),
    ]

    exported = {}
    for short, full_name, frame_list in targets:
        cid = sym_by_name.get(full_name)
        if not cid or cid not in sprites_raw:
            print(f"SKIP {short}: not found")
            continue
        frames = get_sprite(cid)
        sub_dir = OUT_VECTORS / short
        sub_dir.mkdir(parents=True, exist_ok=True)
        saved_frames = []
        for fidx in frame_list:
            if fidx >= len(frames):
                continue
            groups: list[str] = []
            defs_out: list[str] = []
            grad_counter = [0]
            bbox = [1e9, -1e9, 1e9, -1e9]
            render_char(cid, (1.0, 0.0, 0.0, 1.0, 0.0, 0.0), fidx, groups, bbox, defs_out, grad_counter)
            if not groups or bbox[1] <= bbox[0] or bbox[3] <= bbox[2]:
                continue
            pad = 4.0
            vx = bbox[0] - pad
            vy = bbox[2] - pad
            vw = max(16.0, bbox[1] - bbox[0] + pad * 2)
            vh = max(16.0, bbox[3] - bbox[2] + pad * 2)
            defs_xml = f'<defs>{"".join(defs_out)}</defs>' if defs_out else ""
            svg = (
                f'<svg xmlns="http://www.w3.org/2000/svg" width="{vw:.1f}" height="{vh:.1f}" '
                f'viewBox="{vx:.1f} {vy:.1f} {vw:.1f} {vh:.1f}">{defs_xml}{"".join(groups)}</svg>'
            )
            fname = f"f{fidx:03d}.svg"
            (sub_dir / fname).write_text(svg, encoding="utf-8")
            saved_frames.append(fidx)
        exported[short] = saved_frames
        print(f"Exported {short}: {len(saved_frames)} SVG frames (of {len(frames)} total)")

    (OUT_VECTORS / "vector_manifest.json").write_text(json.dumps(exported, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
