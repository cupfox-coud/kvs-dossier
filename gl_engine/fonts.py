"""Scale-aware GPU glyph texture array atlas with cross-platform font fallbacks."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Iterable

import moderngl
from PIL import Image, ImageDraw, ImageFont

_FONT_DIRS = [
    Path("C:/Windows/Fonts"),
    Path(os.environ.get("LOCALAPPDATA", "")) / "Microsoft/Windows/Fonts",
    Path("/usr/share/fonts"),
    Path("/usr/local/share/fonts"),
    Path("/Library/Fonts"),
    Path("/System/Library/Fonts"),
]

# Each role maps to ordered (filename, optional_variation_axes) candidates.
FONT_FALLBACKS: dict[str, list[tuple[str, list[float] | None]]] = {
    "display": [
        ("Anton-Regular.ttf", None),
        ("BebasNeue-Regular.ttf", None),
        ("impact.ttf", None),
        ("bahnschrift.ttf", [700, 75]),
        ("arialbd.ttf", None),
    ],
    "sans": [
        ("bahnschrift.ttf", [600, 86]),
        ("BarlowCondensed-SemiBold.ttf", None),
        ("segoeui.ttf", None),
        ("arial.ttf", None),
    ],
    "sans_light": [
        ("bahnschrift.ttf", [360, 90]),
        ("segoeuil.ttf", None),
        ("arial.ttf", None),
    ],
    "sans_heavy": [
        ("Poppins-ExtraBold.ttf", None),
        ("bahnschrift.ttf", [750, 96]),
        ("Montserrat-VariableFont_wght.ttf", [800]),
        ("arialbd.ttf", None),
    ],
    "sans_italic": [
        ("Poppins-ExtraBoldItalic.ttf", None),
        ("Montserrat-Italic-VariableFont_wght.ttf", [700]),
        ("Poppins-BoldItalic.ttf", None),
        ("arialbi.ttf", None),
    ],
    "serif": [
        ("BodoniModa-VariableFont_opsz,wght.ttf", [48, 700]),
        ("georgiab.ttf", None),
        ("georgia.ttf", None),
        ("timesbd.ttf", None),
    ],
    "serif_display": [
        ("Cormorant-VariableFont_wght.ttf", [600]),
        ("BodoniModa-VariableFont_opsz,wght.ttf", [48, 500]),
        ("LibreCaslonText-Regular.ttf", None),
        ("georgia.ttf", None),
        ("times.ttf", None),
    ],
    "serif_italic": [
        ("Cormorant-Italic-VariableFont_wght.ttf", [600]),
        ("CrimsonText-SemiBoldItalic.ttf", None),
        ("LibreCaslonText-Italic.ttf", None),
        ("georgiai.ttf", None),
        ("timesi.ttf", None),
    ],
    "serif_italic_light": [
        ("Cormorant-Italic-VariableFont_wght.ttf", [400]),
        ("CrimsonText-Italic.ttf", None),
        ("LibreCaslonText-Italic.ttf", None),
        ("georgiai.ttf", None),
        ("timesi.ttf", None),
    ],
    "serif_zh": [
        ("NotoSerifSC-VF.ttf", [850]),
        ("SourceHanSerifSC-Heavy.otf", None),
        ("simsun.ttc", None),
        ("msyhbd.ttc", None),
    ],
    "sans_zh": [
        ("NotoSansSC-VF.ttf", [650]),
        ("SourceHanSansSC-Bold.otf", None),
        ("msyhbd.ttc", None),
        ("msyh.ttc", None),
    ],
    "mono": [
        ("CascadiaMono.ttf", None),
        ("consola.ttf", None),
        ("lucon.ttf", None),
        ("cour.ttf", None),
    ],
}

# Tuple returned by GlyphAtlas.glyph:
# (u0, v0, u1, v1, layer, w_norm, h_norm, off_x_norm, off_y_norm, adv_norm)
GlyphEntry = tuple[float, float, float, float, int, float, float, float, float, float]


def resolve_font(role_or_path: str) -> tuple[str, list[float] | None]:
    """Resolve a logical font role or direct font file path to an existing TTF/OTF/TTC."""
    p = Path(role_or_path)
    if p.exists():
        return (str(p), None)
    candidates = FONT_FALLBACKS.get(role_or_path, FONT_FALLBACKS["sans"])
    for fname, var in candidates:
        for base in _FONT_DIRS:
            if not base or not base.exists():
                continue
            cand = base / fname
            if cand.exists():
                return (str(cand), var)
    # Last resort: recursive check inside user/system font dirs for basename.
    for fname, var in candidates:
        target_low = fname.lower()
        for base in _FONT_DIRS:
            if not base or not base.exists():
                continue
            for found in base.rglob("*"):
                if found.is_file() and found.name.lower() == target_low:
                    return (str(found), var)
    raise FileNotFoundError(f"No usable font found for role {role_or_path!r}")


def choose_bucket_px(visual_px: float) -> int:
    """Pick rasterization size bucket matching rendered scale (0.5x, 1x, 2x/4K)."""
    if visual_px < 64:
        return 72
    if visual_px < 220:
        return 240
    if visual_px < 560:
        return 640
    return 960


class GlyphAtlas:
    """Multi-layer GPU R8 texture-array atlas for crisp mipmapped typography."""

    def __init__(self, gl: moderngl.Context, size: int = 4096, layers: int = 4) -> None:
        self.gl = gl
        self.size = size
        self.layers = layers
        self.tex = gl.texture_array((size, size, layers), 1, dtype="f1")
        self.tex.filter = (moderngl.LINEAR_MIPMAP_LINEAR, moderngl.LINEAR)
        self.tex.anisotropy = 8.0
        self.tex.repeat_x = False
        self.tex.repeat_y = False
        self._entries: dict[tuple[str, str, int], GlyphEntry] = {}
        self._fonts: dict[tuple[str, int], ImageFont.FreeTypeFont] = {}
        self._cursors: list[list[int]] = [[4, 4, 0] for _ in range(layers)]
        self.dirty = True

    def _get_font(self, role: str, px: int) -> ImageFont.FreeTypeFont:
        key = (role, px)
        if key not in self._fonts:
            path, var = resolve_font(role)
            font = ImageFont.truetype(path, px)
            if var is not None:
                try:
                    axes = font.get_variation_axes()
                    vals = var[: len(axes)]
                    if len(vals) < len(axes):
                        vals = vals + [ax.get("default", ax["minimum"]) for ax in axes[len(vals) :]]
                    font.set_variation_by_axes(vals)
                except Exception:
                    pass
            self._fonts[key] = font
        return self._fonts[key]

    def glyph(self, ch: str, role: str, visual_px: float) -> GlyphEntry:
        """Rasterize and cache a glyph scaled appropriately for `visual_px`."""
        px = choose_bucket_px(visual_px)
        key = (ch, role, px)
        cached = self._entries.get(key)
        if cached is not None:
            return cached

        font = self._get_font(role, px)
        pad = 8
        bbox = font.getbbox(ch, anchor="ls")
        if bbox is None:
            bbox = (0, -int(px * 0.7), max(1, int(px * 0.3)), 0)
        x0, y0, x1, y1 = bbox
        w = max(1, int(x1 - x0)) + pad * 2
        h = max(1, int(y1 - y0)) + pad * 2
        if w > self.size - 16 or h > self.size - 16:
            # Guard against huge emoji/rare glyph overflow.
            scale = (self.size - 32) / float(max(w, h))
            px = max(64, int(px * scale))
            font = self._get_font(role, px)
            x0, y0, x1, y1 = font.getbbox(ch, anchor="ls")
            w = max(1, int(x1 - x0)) + pad * 2
            h = max(1, int(y1 - y0)) + pad * 2

        img = Image.new("L", (w, h), 0)
        draw = ImageDraw.Draw(img)
        draw.text((pad - x0, pad - y0), ch, fill=255, font=font, anchor="ls")

        layer_order: Iterable[int]
        if px >= 640 and self.layers >= 4:
            layer_order = (2, 3, 1, 0)
        else:
            layer_order = range(self.layers)

        chosen = -1
        for li in layer_order:
            cur = self._cursors[li]
            if cur[0] + w + 8 > self.size:
                cur[0] = 4
                cur[1] += cur[2] + 8
                cur[2] = 0
            if cur[1] + h + 8 <= self.size:
                chosen = li
                break
        if chosen < 0:
            raise RuntimeError("GlyphAtlas full; lower font buckets or split passes")

        cx, cy, row_h = self._cursors[chosen]
        self.tex.write(img.tobytes(), viewport=(cx, cy, chosen, w, h, 1), alignment=1)
        inv_n = 1.0 / float(self.size)
        adv = float(font.getlength(ch)) / float(px)
        entry: GlyphEntry = (
            cx * inv_n,
            cy * inv_n,
            (cx + w) * inv_n,
            (cy + h) * inv_n,
            chosen,
            w / float(px),
            h / float(px),
            (x0 - pad) / float(px),
            (y0 - pad) / float(px),
            adv,
        )
        self._cursors[chosen] = [cx + w + 8, cy, max(row_h, h)]
        self._entries[key] = entry
        self.dirty = True
        return entry

    def sync(self) -> None:
        if self.dirty:
            self.tex.build_mipmaps()
            self.dirty = False

    def release(self) -> None:
        self.tex.release()
