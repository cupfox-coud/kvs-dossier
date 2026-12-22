"""Split-part high-resolution character rig with pivot articulation and Z-interleaving."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

from .math3d import I4, R, S, T


@dataclass
class PuppetPart:
    """Single native-resolution transparent character layer anchored in canvas space."""

    id: str
    name: str
    path: Path
    rect: tuple[float, float, float, float]  # (x, y, w, h) in full canvas pixels
    pivot: tuple[float, float]  # (px, py) joint pivot in full canvas pixels
    center: tuple[float, float]  # (cx, cy) bbox center in full canvas pixels


class PuppetRig:
    """Multi-part character rig parsed from a positions.json manifest (Cryogenic-compatible).

    Eliminates blurry upscaled animated portraits by keeping every limb, hair lock, garment,
    and eye layer at full native source resolution and allowing 3D rings / typography to weave
    cleanly between front and back parts via `split_after` + `mid_fn`.
    """

    def __init__(self, rig_id: str, width: float, height: float, parts: list[PuppetPart]) -> None:
        self.rig_id = rig_id
        self.width = float(width)
        self.height = float(height)
        self.parts = parts

    @classmethod
    def from_positions(
        cls,
        positions_json: str | Path,
        base_dir: str | Path | None = None,
        rig_id: str | None = None,
    ) -> "PuppetRig":
        pj = Path(positions_json).resolve()
        root = pj.parent if base_dir is None else Path(base_dir).resolve()
        raw = json.loads(pj.read_text(encoding="utf-8"))

        entry: dict
        if isinstance(raw, list):
            if not raw:
                raise ValueError(f"Empty positions manifest: {pj}")
            if rig_id is None:
                entry = raw[0]
            else:
                matches = [item for item in raw if item.get("id") == rig_id]
                if not matches:
                    raise ValueError(f"Rig id {rig_id!r} not found in {pj}")
                entry = matches[0]
        elif isinstance(raw, dict):
            entry = raw
        else:
            raise ValueError(f"Unsupported positions.json format: {pj}")

        cw = float(entry["width"])
        ch = float(entry["height"])
        parts: list[PuppetPart] = []
        for cut in entry.get("cuts", []):
            rx, ry, rw, rh = (float(v) for v in cut["rect"])
            bbox_cx = rx + rw * 0.5
            bbox_cy = ry + rh * 0.5
            piv_raw = cut.get("pivot") or cut.get("center") or (bbox_cx, bbox_cy)
            parts.append(
                PuppetPart(
                    id=str(cut["id"]),
                    name=str(cut.get("name", cut["id"])),
                    path=(root / cut["asset"]).resolve(),
                    rect=(rx, ry, rw, rh),
                    pivot=(float(piv_raw[0]), float(piv_raw[1])),
                    center=(bbox_cx, bbox_cy),
                )
            )
        return cls(str(entry.get("id", pj.stem)), cw, ch, parts)

    def draw(
        self,
        p,
        x: float = 0.0,
        y: float = 0.0,
        scale: float = 1.0,
        rot: float = 0.0,
        anim: dict[str, dict] | None = None,
        split_after: str | None = None,
        mid_fn: Callable[[], None] | None = None,
        order: list[str] | None = None,
        style: str = "direct",
        **img_kwargs,
    ) -> None:
        """Render the articulated rig at (x, y) inside the active camera, optionally weaving mid_fn."""
        prev_m = p.M
        root_m = (I4 if prev_m is None else prev_m) @ T(x, y, 0.0) @ R("z", rot) @ S(scale)
        anim_map = anim or {}

        if order is None:
            ordered = self.parts
        else:
            by_id = {pt.id: pt for pt in self.parts}
            ordered = [by_id[k] for k in order if k in by_id]

        hw_c = self.width * 0.5
        hh_c = self.height * 0.5
        did_mid = False

        for part in ordered:
            cfg = anim_map.get(part.id, {})
            if cfg.get("hidden"):
                if split_after == part.id and mid_fn is not None and not did_mid:
                    p.flush()
                    p.at(prev_m)
                    mid_fn()
                    p.flush()
                    did_mid = True
                continue

            dx = float(cfg.get("dx", 0.0))
            dy = float(cfg.get("dy", 0.0))
            dz = float(cfg.get("z", 0.0))
            pr = float(cfg.get("rot", 0.0))
            ps = float(cfg.get("scale", 1.0))
            psx = float(cfg.get("sx", ps))
            psy = float(cfg.get("sy", ps))

            cx_rel = part.center[0] - hw_c
            cy_rel = part.center[1] - hh_c
            px_rel = part.pivot[0] - hw_c
            py_rel = part.pivot[1] - hh_c

            part_m = (
                root_m
                @ T(px_rel + dx, py_rel + dy, dz)
                @ R("z", pr)
                @ S(psx, psy)
                @ T(cx_rel - px_rel, cy_rel - py_rel, 0.0)
            )
            p.at(part_m)

            kw = dict(img_kwargs)
            if "style" in cfg:
                kw["style"] = cfg["style"]
            else:
                kw["style"] = style
            for opt in ("tint", "c2", "contrast", "exposure", "pitch", "angle", "soft", "dep"):
                if opt in cfg:
                    kw[opt] = cfg[opt]
            if "alpha" in cfg:
                t_col = kw.get("tint", (1.0, 1.0, 1.0, 1.0))
                kw["tint"] = (t_col[0], t_col[1], t_col[2], t_col[3] * float(cfg["alpha"]))

            p.image(part.path, 0.0, 0.0, part.rect[2], part.rect[3], **kw)

            if split_after == part.id and mid_fn is not None and not did_mid:
                p.flush()
                p.at(prev_m)
                mid_fn()
                p.flush()
                did_mid = True

        if split_after is not None and mid_fn is not None and not did_mid:
            p.flush()
            p.at(prev_m)
            mid_fn()
            p.flush()

        p.at(prev_m)
