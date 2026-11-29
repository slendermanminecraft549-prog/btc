"""Extract MP3 audio and JPEG/PNG bitmaps from Battle Cry Age of Myths.swf."""
from __future__ import annotations

import json
import os
import struct
import zlib
from pathlib import Path

SWF_PATH = Path(r"e:\battle cry\btc\Battle Cry Age of Myths.swf")
OUT_AUDIO = Path(r"e:\battle cry\btc\public\assets\audio")
OUT_BITMAPS = Path(r"e:\battle cry\btc\public\assets\bitmaps")


def decompress_swf(path: Path) -> bytes:
    with path.open("rb") as f:
        sig = f.read(3)
        f.read(5)
        raw = f.read()
    if sig == b"CWS":
        return zlib.decompress(raw)
    if sig == b"FWS":
        return raw
    raise ValueError(f"Unsupported SWF signature: {sig!r}")


def strip_swf_jpeg_header(raw: bytes) -> bytes:
    """Remove erroneous SWF FF D9 FF D8 prefix if present."""
    if raw.startswith(b"\xff\xd9\xff\xd8"):
        return raw[4:]
    return raw


def encode_rgba_png(width: int, height: int, rgba: bytes) -> bytes:
    def chunk(tag: bytes, payload: bytes) -> bytes:
        crc = zlib.crc32(tag + payload) & 0xFFFFFFFF
        return struct.pack(">I", len(payload)) + tag + payload + struct.pack(">I", crc)

    stride = width * 4
    rows = bytearray()
    for y in range(height):
        rows.append(0)
        rows.extend(rgba[y * stride : (y + 1) * stride])
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(bytes(rows), 6))
        + chunk(b"IEND", b"")
    )


def main() -> None:
    OUT_AUDIO.mkdir(parents=True, exist_ok=True)
    OUT_BITMAPS.mkdir(parents=True, exist_ok=True)

    data = decompress_swf(SWF_PATH)
    nbits = data[0] >> 3
    pos = (5 + nbits * 4 + 7) // 8 + 4

    jpeg_tables = b""
    symbols: dict[int, str] = {}
    sounds: list[tuple[int, bytes]] = []
    bitmaps: list[tuple[int, int, bytes]] = []
    # Track which sprite/symbol references each bitmap for easy identification
    sprite_refs: dict[int, set[int]] = {}
    shape_bitmap_refs: dict[int, set[int]] = {}

    while pos + 2 <= len(data):
        h = struct.unpack("<H", data[pos : pos + 2])[0]
        pos += 2
        t, l = h >> 6, h & 0x3F
        if l == 0x3F:
            l = struct.unpack("<I", data[pos : pos + 4])[0]
            pos += 4
        body = data[pos : pos + l]
        pos += l
        if t == 8:
            jpeg_tables = body
        elif t == 14:
            cid = struct.unpack("<H", body[:2])[0]
            fmt = body[2] >> 4
            if fmt == 2:  # MP3: skip 2(id)+1(flags)+4(samples)+2(seekSamples)
                sounds.append((cid, body[9:]))
        elif t in (6, 21, 35):
            cid = struct.unpack("<H", body[:2])[0]
            bitmaps.append((cid, t, body))
        elif t == 76:
            cnt = struct.unpack("<H", body[:2])[0]
            p = 2
            for _ in range(cnt):
                cid = struct.unpack("<H", body[p : p + 2])[0]
                p += 2
                end = body.index(b"\x00", p)
                symbols[cid] = body[p:end].decode("utf-8", "replace")
                p = end + 1
        if t == 0:
            break

    # Export all named MP3s
    exported_audio: list[str] = []
    for cid, mp3_bytes in sounds:
        sym = symbols.get(cid, "")
        if not sym:
            continue
        short = sym.split(".")[-1]
        out_file = OUT_AUDIO / f"{short}.mp3"
        out_file.write_bytes(mp3_bytes)
        exported_audio.append(short)

    # Export all bitmaps
    has_pil = False
    try:
        from PIL import Image  # type: ignore
        import io
        has_pil = True
    except Exception:
        pass

    exported_bitmaps: list[dict[str, object]] = []
    for cid, tag, body in bitmaps:
        if tag == 6:
            # DefineBits uses JPEGTables (strip trailing EOI from tables and leading SOI from data)
            raw = strip_swf_jpeg_header(body[2:])
            if jpeg_tables:
                tbl = strip_swf_jpeg_header(jpeg_tables)
                if tbl.endswith(b"\xff\xd9"):
                    tbl = tbl[:-2]
                if raw.startswith(b"\xff\xd8"):
                    raw = raw[2:]
                raw = tbl + raw
            out_path = OUT_BITMAPS / f"bmp_{cid}.jpg"
            out_path.write_bytes(raw)
            exported_bitmaps.append({"id": cid, "file": out_path.name, "tag": tag, "bytes": len(raw)})
        elif tag == 21:
            raw = strip_swf_jpeg_header(body[2:])
            ext = "png" if raw.startswith(b"\x89PNG") else "jpg"
            out_path = OUT_BITMAPS / f"bmp_{cid}.{ext}"
            out_path.write_bytes(raw)
            exported_bitmaps.append({"id": cid, "file": out_path.name, "tag": tag, "bytes": len(raw)})
        elif tag == 35:
            img_len = struct.unpack("<I", body[2:6])[0]
            raw = strip_swf_jpeg_header(body[6 : 6 + img_len])
            alpha_compressed = body[6 + img_len :]
            if raw.startswith(b"\x89PNG"):
                out_path = OUT_BITMAPS / f"bmp_{cid}.png"
                out_path.write_bytes(raw)
                exported_bitmaps.append({"id": cid, "file": out_path.name, "tag": tag, "bytes": len(raw)})
            elif has_pil and alpha_compressed:
                img = Image.open(io.BytesIO(raw)).convert("RGBA")
                alpha_bytes = zlib.decompress(alpha_compressed)
                if len(alpha_bytes) == img.width * img.height:
                    img.putalpha(Image.frombytes("L", img.size, alpha_bytes))
                out_path = OUT_BITMAPS / f"bmp_{cid}.png"
                img.save(out_path, "PNG")
                exported_bitmaps.append({"id": cid, "file": out_path.name, "tag": tag, "w": img.width, "h": img.height})
            else:
                out_path = OUT_BITMAPS / f"bmp_{cid}.jpg"
                out_path.write_bytes(raw)
                exported_bitmaps.append({"id": cid, "file": out_path.name, "tag": tag, "bytes": len(raw)})

    print(f"Exported {len(exported_audio)} named MP3 audio files to {OUT_AUDIO}")
    print(f"Exported {len(exported_bitmaps)} bitmaps to {OUT_BITMAPS} (PIL={has_pil})")

    manifest = {"audio": sorted(exported_audio), "bitmaps": exported_bitmaps}
    (OUT_BITMAPS.parent / "media_manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
