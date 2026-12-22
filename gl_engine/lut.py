"""3D .cube LUT parser and GPU Texture3D bank for filmic BT.709/sRGB grading."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import moderngl
import numpy as np

_BUILTIN_LOOKS_DIR = Path(__file__).resolve().parent.parent / ".claude/skills/ice-motion-design/libraries/looks"
BUILTIN_LOOKS: tuple[str, ...] = ("pearl", "brine", "indigo", "iris", "dawn")


@dataclass
class CubeLut:
    """Parsed 3D LUT in standard OpenGL layout (R fastest / x, G middle / y, B slowest / z)."""

    size: int
    domain_min: tuple[float, float, float]
    domain_max: tuple[float, float, float]
    data: np.ndarray  # float32 shape (size, size, size, 3)


def resolve_look(name_or_path: str | Path) -> Path:
    """Resolve a named built-in look ('pearl'|'brine'|'indigo'|'iris'|'dawn') or a .cube file path."""
    raw = str(name_or_path).strip()
    cand = Path(raw)
    if cand.exists():
        return cand.resolve()
    stem = raw.lower().removesuffix(".cube")
    builtin = _BUILTIN_LOOKS_DIR / f"{stem}.cube"
    if builtin.exists():
        return builtin.resolve()
    raise FileNotFoundError(
        f"LUT {name_or_path!r} not found (built-ins: {', '.join(BUILTIN_LOOKS)} in {_BUILTIN_LOOKS_DIR})"
    )


def parse_cube(path: str | Path) -> CubeLut:
    """Parse an Adobe / DaVinci Resolve 3D .cube LUT file."""
    p = resolve_look(path)
    size = 0
    dmin = (0.0, 0.0, 0.0)
    dmax = (1.0, 1.0, 1.0)
    values: list[tuple[float, float, float]] = []

    with open(p, "r", encoding="utf-8", errors="replace") as fp:
        for raw_line in fp:
            line = raw_line.strip()
            if not line or line.startswith("#"):
                continue
            parts = line.split()
            head = parts[0].upper()
            if head == "LUT_3D_SIZE":
                size = int(parts[1])
            elif head == "DOMAIN_MIN":
                dmin = (float(parts[1]), float(parts[2]), float(parts[3]))
            elif head == "DOMAIN_MAX":
                dmax = (float(parts[1]), float(parts[2]), float(parts[3]))
            elif head in ("TITLE", "LUT_1D_SIZE", "LUT_1D_INPUT_RANGE", "LUT_3D_INPUT_RANGE"):
                continue
            elif len(parts) >= 3:
                values.append((float(parts[0]), float(parts[1]), float(parts[2])))

    if size <= 1:
        raise ValueError(f"Invalid or missing LUT_3D_SIZE in {p}")
    expected = size * size * size
    if len(values) != expected:
        raise ValueError(f"LUT {p}: expected {expected} RGB rows for size {size}, got {len(values)}")

    arr = np.asarray(values, dtype=np.float32).reshape((size, size, size, 3))
    return CubeLut(size=size, domain_min=dmin, domain_max=dmax, data=arr)


class LutBank:
    """GPU Texture3D cache for .cube 3D LUTs with a 1x1x1 identity fallback."""

    def __init__(self, gl: moderngl.Context) -> None:
        self.gl = gl
        self._cache: dict[str, tuple[moderngl.Texture3D, CubeLut]] = {}
        ident = np.array([0.0, 0.0, 0.0], dtype=np.float32)
        self.fallback = gl.texture3d((1, 1, 1), 3, data=ident.tobytes(), dtype="f4")
        self.fallback.filter = (moderngl.LINEAR, moderngl.LINEAR)
        self.fallback.repeat_x = False
        self.fallback.repeat_y = False
        self.fallback.repeat_z = False

    def load(self, name_or_path: str | Path) -> tuple[moderngl.Texture3D, CubeLut]:
        p = resolve_look(name_or_path)
        key = str(p)
        cached = self._cache.get(key)
        if cached is not None:
            return cached
        lut = parse_cube(p)
        tex = self.gl.texture3d((lut.size, lut.size, lut.size), 3, data=lut.data.tobytes(), dtype="f4")
        tex.filter = (moderngl.LINEAR, moderngl.LINEAR)
        tex.repeat_x = False
        tex.repeat_y = False
        tex.repeat_z = False
        self._cache[key] = (tex, lut)
        return tex, lut

    def release(self) -> None:
        for tex, _ in self._cache.values():
            tex.release()
        self._cache.clear()
        self.fallback.release()
