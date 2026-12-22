"""3D transforms, viewport math, and linear-light color utilities."""

from __future__ import annotations

import math
from typing import Iterable

import numpy as np

I4: np.ndarray = np.eye(4, dtype=np.float64)


def srgb_channel_to_linear(v: float) -> float:
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def linear_rgb(hex_str: str, a: float = 1.0) -> tuple[float, float, float, float]:
    """Parse '#RRGGBB' (or 'RRGGBB') into linear-light RGBA tuple."""
    h = hex_str.lstrip("#")
    if len(h) == 3:
        h = "".join(ch * 2 for ch in h)
    r, g, b = (srgb_channel_to_linear(int(h[i : i + 2], 16) / 255.0) for i in (0, 2, 4))
    return (r, g, b, float(a))


def srgb_to_linear_array(arr: np.ndarray) -> np.ndarray:
    """Vectorized sRGB [0..1] -> linear [0..1] for RGB or RGBA float arrays."""
    out = np.asarray(arr, dtype=np.float32).copy()
    rgb = np.clip(out[..., :3], 0.0, 1.0)
    out[..., :3] = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    return out


def alpha_mul(
    color: tuple[float, float, float, float], factor: float
) -> tuple[float, float, float, float]:
    return (color[0], color[1], color[2], color[3] * float(factor))


def mix_color(
    a: tuple[float, float, float, float],
    b: tuple[float, float, float, float],
    t: float,
) -> tuple[float, float, float, float]:
    k = float(t)
    return tuple(a[i] + (b[i] - a[i]) * k for i in range(4))  # type: ignore[return-value]


def emissive(
    color: tuple[float, float, float, float], gain: float
) -> tuple[float, float, float, float]:
    g = float(gain)
    return (color[0] * g, color[1] * g, color[2] * g, color[3])


def T(x: float = 0.0, y: float = 0.0, z: float = 0.0) -> np.ndarray:
    m = np.eye(4, dtype=np.float64)
    m[0, 3] = x
    m[1, 3] = y
    m[2, 3] = z
    return m


def S(sx: float, sy: float | None = None, sz: float | None = None) -> np.ndarray:
    m = np.eye(4, dtype=np.float64)
    m[0, 0] = sx
    m[1, 1] = sx if sy is None else sy
    m[2, 2] = sx if sz is None else sz
    return m


def R(axis: str, deg: float) -> np.ndarray:
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    m = np.eye(4, dtype=np.float64)
    ax = axis.lower()
    if ax == "z":
        m[0, 0], m[0, 1] = c, -s
        m[1, 0], m[1, 1] = s, c
    elif ax == "x":
        m[1, 1], m[1, 2] = c, -s
        m[2, 1], m[2, 2] = s, c
    elif ax == "y":
        m[0, 0], m[0, 2] = c, s
        m[2, 0], m[2, 2] = -s, c
    else:
        raise ValueError(f"Unknown rotation axis: {axis!r}")
    return m


def Raxis(unit_axis: Iterable[float], deg: float) -> np.ndarray:
    u = np.asarray(list(unit_axis), dtype=np.float64)
    norm = float(np.linalg.norm(u))
    if norm < 1e-12:
        return np.eye(4, dtype=np.float64)
    u = u / norm
    a = math.radians(deg)
    k = np.array(
        [
            [0.0, -u[2], u[1]],
            [u[2], 0.0, -u[0]],
            [-u[1], u[0], 0.0],
        ],
        dtype=np.float64,
    )
    m = np.eye(4, dtype=np.float64)
    m[:3, :3] = np.eye(3) + math.sin(a) * k + (1.0 - math.cos(a)) * (k @ k)
    return m


def cam(
    x: float = 0.0,
    y: float = 0.0,
    zoom: float = 1.0,
    roll: float = 0.0,
    pitch: float = 0.0,
    yaw: float = 0.0,
    z: float = 0.0,
    ox: float = 0.0,
    oy: float = 0.0,
) -> np.ndarray:
    """Build world-to-view camera matrix.

    (x, y, z) is the look-at world point; (ox, oy) places that point relative to frame center.
    """
    return T(ox, oy, 0.0) @ S(zoom) @ R("x", pitch) @ R("y", yaw) @ R("z", roll) @ T(-x, -y, -z)


def project_point(
    matrix: np.ndarray,
    x: float,
    y: float,
    z: float = 0.0,
    ref_w: float = 1920.0,
    ref_h: float = 1080.0,
    focal: float = 1750.0,
) -> tuple[float, float, float]:
    """Project local point (x, y, z) via C @ M matrix into top-left pixel coordinates."""
    v = matrix @ np.array([x, y, z, 1.0], dtype=np.float64)
    denom = max(1.0, focal - float(v[2]))
    k = focal / denom
    sx = float(v[0]) * k + ref_w * 0.5
    sy = float(v[1]) * k + ref_h * 0.5
    return (sx, sy, k)


def world_to_screen(
    world_pt: tuple[float, float],
    cam_center: tuple[float, float],
    scale: float,
    frame_origin: tuple[float, float] = (960.0, 540.0),
) -> tuple[float, float]:
    """2D viewport equation: P = O + s * (W - C)."""
    return (
        frame_origin[0] + scale * (world_pt[0] - cam_center[0]),
        frame_origin[1] + scale * (world_pt[1] - cam_center[1]),
    )


def camera_for_target(
    world_pt: tuple[float, float],
    screen_pt: tuple[float, float],
    scale: float,
    frame_origin: tuple[float, float] = (960.0, 540.0),
) -> tuple[float, float]:
    """Inverse 2D viewport equation keeping world_pt pinned at screen_pt under zoom s."""
    s = max(1e-6, scale)
    return (
        world_pt[0] - (screen_pt[0] - frame_origin[0]) / s,
        world_pt[1] - (screen_pt[1] - frame_origin[1]) / s,
    )
