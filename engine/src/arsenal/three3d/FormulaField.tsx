import React, {useMemo} from 'react';
import {AbsoluteFill, useVideoConfig} from 'remotion';
import {rng} from '../core/random';
import {useTheme} from '../core/theme';

/**
 * 3D depth-of-field field of floating formulas / symbols / glyphs.
 * Rendered as real text (crisp at any size, any installed font) and projected with a pinhole
 * camera computed here, so depth, parallax and focus blur are exact and deterministic.
 *
 *  travel   camera distance flown along z (frame-driven); items wrap, the field is endless
 *  focus    z distance from the camera that is sharp; everything else blurs with distance
 *  pan      camera x/y offset in world units (parallax)
 * Use it as Z-Back texture, as Z-Front blur occluders (focus far, items near), or over a TK66
 * clip as one of its two code enhancements.
 */
export const FormulaField: React.FC<{
  symbols?: string[];
  count?: number;
  travel?: number;
  focus?: number;
  aperture?: number; // blur px per world unit away from focus
  pan?: [number, number];
  depth?: [number, number]; // near, far in world units
  spread?: [number, number]; // half extents in world units
  size?: number; // glyph size in px for an item AT the focus distance (nearer = bigger, by perspective)
  color?: string;
  accent?: string;
  font?: string;
  seed?: number;
  opacity?: number;
  spinEvery?: number; // every Nth item slowly rotates (0 = none)
  rotation?: number; // radians applied to spinning items (frame-driven)
}> = ({symbols, count = 46, travel = 0, focus = 6, aperture = 2.2, pan = [0, 0], depth = [1.5, 22], spread = [9, 5], size = 44, color, accent, font, seed = 5, opacity = 1, spinEvery = 4, rotation = 0}) => {
  const {width, height} = useVideoConfig();
  const theme = useTheme();
  const pool = symbols ?? theme.symbols;
  const items = useMemo(() => {
    const r = rng(seed);
    return Array.from({length: count}, (_, i) => ({
      x: (r() * 2 - 1) * spread[0],
      y: (r() * 2 - 1) * spread[1],
      z: r(),
      text: pool[Math.floor(r() * pool.length) % pool.length],
      s: 0.6 + r() * 1.3,
      rot: (r() - 0.5) * 0.5,
      hot: r() > 0.9,
      i,
    }));
  }, [count, seed, spread[0], spread[1], pool]);
  const range = depth[1] - depth[0];
  const focal = height * 0.9;
  return (
    <AbsoluteFill style={{overflow: 'hidden', opacity}}>
      {items
        .map((it) => {
          const z = depth[0] + ((((it.z * range - travel) % range) + range) % range);
          return {...it, zc: z};
        })
        .sort((a, b) => b.zc - a.zc)
        .map((it) => {
          const k = focal / it.zc / 100;
          const x = width / 2 + (it.x - pan[0]) * k * 100;
          const y = height / 2 + (it.y - pan[1]) * k * 100;
          if (x < -400 || x > width + 400 || y < -300 || y > height + 300) return null;
          const blur = Math.min(40, Math.abs(it.zc - focus) * aperture * (it.zc < focus ? 1.6 : 0.7));
          const edge = Math.min(1, (it.zc - depth[0]) / 0.8) * Math.min(1, (depth[1] - it.zc) / 4);
          const fs = (size * it.s * focus) / it.zc; // `size` = glyph px at the focus distance
          return (
            <div
              key={it.i}
              style={{
                position: 'absolute',
                left: x,
                top: y,
                transform: `translate(-50%, -50%) rotate(${it.rot + (spinEvery && it.i % spinEvery === 0 ? rotation : 0)}rad)`,
                fontFamily: font ?? theme.fonts.math,
                fontSize: fs,
                lineHeight: 1,
                whiteSpace: 'nowrap',
                color: it.hot ? accent ?? theme.palette.accent : color ?? theme.palette.ink,
                filter: blur > 0.6 ? `blur(${blur.toFixed(1)}px)` : undefined,
                opacity: edge * (0.35 + 0.65 * Math.min(1, 6 / it.zc)),
              }}
            >
              {it.text}
            </div>
          );
        })}
    </AbsoluteFill>
  );
};
