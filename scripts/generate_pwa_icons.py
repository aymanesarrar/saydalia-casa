#!/usr/bin/env python3
"""
Deterministic PWA icon & SVG favicon generator for Pharmacie24.ma.
Uses Pillow if available, otherwise falls back to a pure-stdlib zlib/struct PNG writer.
Generates:
  - public/icons/icon-192.png (192x192)
  - public/icons/icon-512.png (512x512)
  - public/icons/apple-touch-icon.png (180x180)
  - public/favicon.svg
"""

from __future__ import annotations

import os
import struct
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC = os.path.join(ROOT, "public")
ICONS_DIR = os.path.join(PUBLIC, "icons")

BG_R, BG_G, BG_B = 5, 150, 105  # #059669 emerald
FG_R, FG_G, FG_B = 255, 255, 255


def _rounded_rect_sdf(px: float, py: float, cx: float, cy: float, half_w: float, half_h: float, r: float) -> float:
    dx = abs(px - cx) - (half_w - r)
    dy = abs(py - cy) - (half_h - r)
    ox = max(dx, 0.0)
    oy = max(dy, 0.0)
    return (ox * ox + oy * oy) ** 0.5 + min(max(dx, dy), 0.0) - r


def _cross_coverage(x: int, y: int, size: int) -> float:
    """Anti-aliased coverage [0, 1] for centered white pharmacy cross."""
    px = x + 0.5
    py = y + 0.5
    c = size * 0.5
    half_len = size * 0.29
    half_thick = size * 0.105
    corner_r = size * 0.025

    d_vert = _rounded_rect_sdf(px, py, c, c, half_thick, half_len, corner_r)
    d_horiz = _rounded_rect_sdf(px, py, c, c, half_len, half_thick, corner_r)
    d = min(d_vert, d_horiz)
    # 1px smooth anti-aliasing edge
    return max(0.0, min(1.0, 0.5 - d))


def _write_png_stdlib(path: str, size: int) -> None:
    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    rows = bytearray()
    for y in range(size):
        rows.append(0)  # filter type 0 (None)
        for x in range(size):
            t = _cross_coverage(x, y, size)
            if t <= 0.0:
                rows.extend((BG_R, BG_G, BG_B))
            elif t >= 1.0:
                rows.extend((FG_R, FG_G, FG_B))
            else:
                r = round(BG_R + (FG_R - BG_R) * t)
                g = round(BG_G + (FG_G - BG_G) * t)
                b = round(BG_B + (FG_B - BG_B) * t)
                rows.extend((r, g, b))

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)  # 8-bit RGB
    idat = zlib.compress(bytes(rows), level=9)
    png_bytes = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png_bytes)


def _write_png_pillow(path: str, size: int) -> None:
    from PIL import Image, ImageDraw

    scale = 4
    s = size * scale
    img = Image.new("RGB", (s, s), (BG_R, BG_G, BG_B))
    draw = ImageDraw.Draw(img)
    c = s / 2.0
    hl = s * 0.29
    ht = s * 0.105
    cr = round(s * 0.025)
    draw.rounded_rectangle([c - ht, c - hl, c + ht, c + hl], radius=cr, fill=(FG_R, FG_G, FG_B))
    draw.rounded_rectangle([c - hl, c - ht, c + hl, c + ht], radius=cr, fill=(FG_R, FG_G, FG_B))
    img.resize((size, size), Image.Resampling.LANCZOS).save(path, format="PNG", optimize=True)


def generate_png(path: str, size: int) -> None:
    try:
        import PIL  # noqa: F401
        _write_png_pillow(path, size)
    except ImportError:
        _write_png_stdlib(path, size)


def generate_svg(path: str) -> None:
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">\n'
        '  <rect width="64" height="64" rx="16" fill="#059669"/>\n'
        '  <path d="M25.5 13.5h13v12h12v13h-12v12h-13v-12h-12v-13h12v-12Z" fill="#FFFFFF"/>\n'
        '</svg>\n'
    )
    with open(path, "w", encoding="utf-8") as f:
        f.write(svg)


def main() -> None:
    os.makedirs(ICONS_DIR, exist_ok=True)
    targets = [
        ("icon-192.png", 192),
        ("icon-512.png", 512),
        ("apple-touch-icon.png", 180),
    ]
    for name, size in targets:
        out = os.path.join(ICONS_DIR, name)
        generate_png(out, size)
        print(f"Generated {out} ({os.path.getsize(out)} bytes)")
    svg_out = os.path.join(PUBLIC, "favicon.svg")
    generate_svg(svg_out)
    print(f"Generated {svg_out} ({os.path.getsize(svg_out)} bytes)")


if __name__ == "__main__":
    main()
