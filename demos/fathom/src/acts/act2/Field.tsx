// FATHOM · ACT 2 · the fall, made of type. The arsenal's FormulaField flies symbols along z (a camera moving
// forward); a descent needs them rushing UP past the lens, so this act has its own field and streaks.
// All pure functions of props; the caller passes eased distances.
import React, {useMemo} from 'react';
import {AbsoluteFill} from 'remotion';
import {Theme, ThemeProvider, clamp01, hash2, useTheme} from '@arsenal';
import {H, W} from './track';

const mod = (a: number, n: number) => ((a % n) + n) % n;

/** Positive / negative: swaps ink and base for every house part inside, so one layout prints both ways. */
export const Negative: React.FC<{on: boolean; children: React.ReactNode}> = ({on, children}) => {
  const theme = useTheme();
  const t = useMemo<Theme>(() => (on ? {...theme, palette: {...theme.palette, base: theme.palette.ink, ink: theme.palette.base}} : theme), [theme, on]);
  return <ThemeProvider theme={t}>{children}</ThemeProvider>;
};

/**
 * One column of rising glyphs. All glyphs of a lane share one depth, hence one speed, so they can never overtake or
 * touch each other; lanes stand side by side. `windows` = the y ranges (px) in which the lane is printed: a glyph is
 * gone before its box reaches an end, which keeps it off the type and the instruments of the layout.
 */
export type Lane = {x: number; z: number; gap: number; kind: 'sounding' | 'symbol' | 'mix'; windows?: [number, number][]};

/**
 * Depth-of-field field of symbols and soundings rising past the camera.
 *  travel  px risen by a glyph at depth 1 (eased by the caller); near lanes (z > 1) rise faster
 *  speed   0..1 current fall speed: stretches the glyphs along the fall
 *  focus   depth that is sharp; everything else blurs with distance
 */
export const Rise: React.FC<{travel: number; lanes: Lane[]; speed?: number; seed?: number; size?: number; focus?: number; aperture?: number; color?: string; opacity?: number}> = ({travel, lanes, speed = 0, seed = 4, size = 30, focus = 1, aperture = 4.5, color, opacity = 1}) => {
  const theme = useTheme();
  const c = color ?? theme.palette.base;
  const short = useMemo(() => theme.symbols.filter((x) => x.length <= 9), [theme.symbols]);
  return (
    <AbsoluteFill style={{overflow: 'hidden', opacity, pointerEvents: 'none'}}>
      {lanes.map((L, li) => {
        const fs = size * L.z;
        const tall = 1 + Math.min(1.1, speed * L.z * 0.32);
        const half = fs * 0.55 * tall;
        const n = Math.ceil((H * 1.5) / L.gap) + 1;
        const span = n * L.gap;
        const blur = Math.min(26, Math.max(0, Math.abs(L.z - focus) - 0.25) * aperture);
        return Array.from({length: n}).map((_, k) => {
          const y = mod((k + hash2(li, seed)) * L.gap - travel * L.z, span) - (span - H) / 2;
          const inside = L.windows ? Math.max(0, ...L.windows.map(([a, b]) => Math.min(clamp01((y - half - a) / 36), clamp01((b - y - half) / 36)))) : 1;
          if (inside <= 0.01) return null;
          const sounding = L.kind === 'sounding' || (L.kind === 'mix' && (k + li) % 2 === 0);
          return (
            <div
              key={`${li}-${k}`}
              style={{
                position: 'absolute',
                left: L.x,
                top: y,
                transform: `translate(-50%, -50%) rotate(${((hash2(k, seed + li * 7 + 3) - 0.5) * 8).toFixed(2)}deg) scaleY(${tall})`,
                fontFamily: sounding ? theme.fonts.serif : theme.fonts.math,
                fontStyle: sounding ? 'italic' : 'normal',
                fontSize: fs,
                lineHeight: 1,
                whiteSpace: 'nowrap',
                color: c,
                filter: blur > 0.6 ? `blur(${blur.toFixed(1)}px)` : undefined,
                opacity: inside * (L.z > focus + 0.3 ? 0.62 : 0.8),
              }}
            >
              {sounding ? (
                <>
                  {1000 + Math.floor(hash2(k, seed + li * 13 + 1) * 8900)}
                  <span style={{fontSize: '0.62em', verticalAlign: '-0.28em'}}>{Math.floor(hash2(k, seed + li * 13 + 2) * 10)}</span>
                </>
              ) : (
                short.filter((_, i) => i % 2 === (li >> 1) % 2)[k % Math.floor(short.length / 2)]
              )}
            </div>
          );
        });
      })}
    </AbsoluteFill>
  );
};

/** Vertical streaks (water rushing past). Length and weight follow the fall speed; nothing is drawn at rest. */
export const Streaks: React.FC<{travel: number; speed: number; count?: number; seed?: number; color?: string; opacity?: number; x?: [number, number]; len?: number}> = ({travel, speed, count = 70, seed = 9, color, opacity = 1, x = [0, 1], len = 620}) => {
  const theme = useTheme();
  if (speed < 0.02) return null;
  const c = color ?? theme.palette.base;
  const span = H * 2;
  return (
    <AbsoluteFill style={{pointerEvents: 'none', opacity}}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        {Array.from({length: count}).map((_, i) => {
          const z = 0.35 + hash2(i, seed) * 1.5;
          const L = (0.25 + hash2(i, seed + 1) * 0.75) * len * speed * z;
          const y = mod(hash2(i, seed + 2) * span - travel * z * 2.2, span) - H * 0.5;
          const px = (x[0] + hash2(i, seed + 3) * (x[1] - x[0])) * W;
          const w = (0.6 + hash2(i, seed + 4) * 1.6) * z;
          return <polygon key={i} points={`${px},${y} ${px + w},${y + L * 0.2} ${px},${y + L} ${px - w},${y + L * 0.2}`} fill={c} fillOpacity={0.25 + 0.6 * hash2(i, seed + 5)} />;
        })}
      </svg>
    </AbsoluteFill>
  );
};

/** One giant glyph or word placed by its centre (fractions of nothing: plain px). */
export const Giant: React.FC<{children: React.ReactNode; x: number; y: number; size: number; color: string; font?: string; weight?: number; outline?: boolean; transform?: string; style?: React.CSSProperties}> = ({children, x, y, size, color, font, weight = 400, outline = false, transform = '', style}) => {
  const theme = useTheme();
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        transform: `translate(-50%, -50%) ${transform}`,
        fontFamily: font ?? theme.fonts.display,
        fontWeight: weight,
        fontSize: size,
        lineHeight: font ? 1 : 0.86,
        whiteSpace: 'nowrap',
        color: outline ? 'transparent' : color,
        WebkitTextStroke: outline ? `${Math.max(2, size * 0.011)}px ${color}` : undefined,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** Halftone fall-off printed over an area: dots of `color`, dense at one end, gone at the other. */
export const DotFade: React.FC<{color: string; to?: 'top' | 'bottom' | 'left' | 'right'; from?: number; until?: number; cell?: number; fill?: number; style?: React.CSSProperties}> = ({color, to = 'bottom', from = 0, until = 100, cell = 8, fill = 46, style}) => {
  const mask = `linear-gradient(to ${to}, transparent ${from}%, #000 ${until}%)`;
  return <AbsoluteFill style={{backgroundImage: `radial-gradient(${color} ${fill}%, transparent ${fill + 3}%)`, backgroundSize: `${cell}px ${cell}px`, maskImage: mask, WebkitMaskImage: mask, pointerEvents: 'none', ...style}} />;
};
