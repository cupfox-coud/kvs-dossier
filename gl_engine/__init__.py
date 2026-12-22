"""gl_engine: linear-light OpenGL 4.3 optical printer & motion engine for KVS v2.2."""

from .editorial import draw_editorial_thread, draw_folio_mark, draw_mixed_line
from .fx3d import draw_ribbon_3d, sandwich, voronoi_cells
from .lut import BUILTIN_LOOKS, CubeLut, LutBank, parse_cube, resolve_look
from .math3d import (
    I4,
    R,
    Raxis,
    S,
    T,
    alpha_mul,
    cam,
    camera_for_target,
    emissive,
    linear_rgb,
    mix_color,
    project_point,
    srgb_to_linear_array,
    world_to_screen,
)
from .media import MediaBank, SequenceHandle, VideoHandle
from .printer import OpticalPrinter
from .puppet import PuppetPart, PuppetRig

__all__ = [
    "I4",
    "T",
    "S",
    "R",
    "Raxis",
    "cam",
    "linear_rgb",
    "srgb_to_linear_array",
    "alpha_mul",
    "mix_color",
    "emissive",
    "project_point",
    "world_to_screen",
    "camera_for_target",
    "OpticalPrinter",
    "MediaBank",
    "SequenceHandle",
    "VideoHandle",
    "BUILTIN_LOOKS",
    "CubeLut",
    "LutBank",
    "parse_cube",
    "resolve_look",
    "PuppetPart",
    "PuppetRig",
    "voronoi_cells",
    "draw_ribbon_3d",
    "sandwich",
    "draw_mixed_line",
    "draw_editorial_thread",
    "draw_folio_mark",
]
