import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {Ease, prog} from '../core/easing';
import {hash2, rng} from '../core/random';
import {hexToRgb, rgba, useTheme} from '../core/theme';
import {useBeat} from '../core/beats';
import {Media, MediaSource} from '../core/Media';

/**
 * 2.35:1 widescreen breather. `open` 0 = 16:9, 1 = full letterbox; drive it with an eased value
 * only. Opening the bars during the vacuum and snapping them shut on the drop is the classic use.
 * `beatBreath` (px, default 0) pumps the bars on every beat: a periodic twitch, leave it off.
 */
export const Letterbox: React.FC<{open: number; ratio?: number; color?: string; beatBreath?: number; children?: React.ReactNode}> = ({open, ratio = 2.35, color = '#000', beatBreath = 0, children}) => {
  const {width, height} = useVideoConfig();
  const beat = useBeat();
  const full = (height - width / ratio) / 2;
  const h = Math.max(0, full * open + (open > 0.05 ? beatBreath * beat.pulse : 0));
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: h, background: color}} />
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: h, background: color}} />
      {children}
    </AbsoluteFill>
  );
};

/**
 * Slanted comic panels. Each panel holds any media and pans at its own speed; panels slam in
 * from alternating sides. Gutter colour and slant come from the film's own grammar.
 */
export const SlantPanels: React.FC<{
  panels: {source: MediaSource; pan?: number; zoom?: number; position?: string; tint?: string}[];
  start?: number;
  slant?: number; // deg
  gutter?: number; // px
  gutterColor?: string;
  each?: number; // stagger frames
  weights?: number[]; // relative widths
}> = ({panels, start = 0, slant = 12, gutter = 14, gutterColor, each = 3, weights}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const theme = useTheme();
  const w = weights ?? panels.map(() => 1);
  const total = w.reduce((a, b) => a + b, 0);
  const off = Math.tan((slant * Math.PI) / 180) * height;
  let x = -off / 2;
  const span = width + off;
  return (
    <AbsoluteFill style={{background: gutterColor ?? theme.palette.ink, overflow: 'hidden'}}>
      {panels.map((p, i) => {
        const pw = (w[i] / total) * span;
        const x0 = x;
        x += pw;
        const e = prog(frame, start + i * each, 14, Ease.expoOut);
        const dir = i % 2 ? 1 : -1;
        const pan = (p.pan ?? (i % 2 ? -1 : 1)) * (frame - start) * 0.9;
        const g = gutter / 2;
        const clip = `polygon(${x0 + off + g}px 0, ${x0 + pw + off - g}px 0, ${x0 + pw - g}px ${height}px, ${x0 + g}px ${height}px)`;
        return (
          <AbsoluteFill key={i} style={{clipPath: clip, transform: `translateY(${(1 - e) * dir * height}px)`}}>
            <div style={{position: 'absolute', left: x0 - 80, width: pw + off + 160, top: -40, height: height + 80, transform: `translate(${pan * 0.25}px, ${pan}px) scale(${(p.zoom ?? 1.12) + (1 - e) * 0.3})`}}>
              <Media source={p.source} position={p.position} />
            </div>
            {p.tint ? <AbsoluteFill style={{background: p.tint, mixBlendMode: 'multiply'}} /> : null}
          </AbsoluteFill>
        );
      })}
    </AbsoluteFill>
  );
};

/** Deterministic film grain / paper tooth over anything. Re-seeds every `hold` frames. */
export const Grain: React.FC<{amount?: number; size?: number; hold?: number; blend?: React.CSSProperties['mixBlendMode']}> = ({amount = 0.14, size = 0.9, hold = 2, blend = 'overlay'}) => {
  const frame = useCurrentFrame();
  const seed = Math.floor(frame / hold) % 97;
  const id = `kvs-grain-${seed}`;
  return (
    <AbsoluteFill style={{mixBlendMode: blend, opacity: amount, pointerEvents: 'none'}}>
      <svg width="100%" height="100%">
        <filter id={id}>
          <feTurbulence type="fractalNoise" baseFrequency={size} numOctaves={2} seed={seed} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#${id})`} />
      </svg>
    </AbsoluteFill>
  );
};

/** Foreground bokeh: big out-of-focus particles drifting across Z-Front. */
export const Bokeh: React.FC<{count?: number; colors?: string[]; seed?: number; blur?: number; size?: [number, number]; speed?: number; shape?: 'disc' | 'shard' | 'bar'; opacity?: number}> = ({count = 14, colors, seed = 7, blur = 22, size = [60, 260], speed = 1, shape = 'disc', opacity = 0.75}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const theme = useTheme();
  const cs = colors ?? [theme.palette.primary, theme.palette.accent, theme.palette.base];
  const r = rng(seed);
  return (
    <AbsoluteFill style={{pointerEvents: 'none', overflow: 'hidden'}}>
      {Array.from({length: count}).map((_, i) => {
        const x0 = r() * 1.4 - 0.2;
        const y0 = r() * 1.4 - 0.2;
        const s = size[0] + r() * (size[1] - size[0]);
        const vx = (r() - 0.5) * 2.4 * speed;
        const vy = (-0.4 - r()) * 1.3 * speed;
        const ph = r() * 100;
        const x = (((x0 * width + vx * frame) % (width * 1.4)) + width * 1.4) % (width * 1.4) - width * 0.2;
        const y = (((y0 * height + vy * frame) % (height * 1.4)) + height * 1.4) % (height * 1.4) - height * 0.2;
        const c = cs[i % cs.length];
        const rot = (ph + frame * (0.3 + (i % 3) * 0.2)) % 360;
        const tw = 0.6 + 0.4 * Math.sin((frame + ph) / 9);
        const base: React.CSSProperties = {position: 'absolute', left: x, top: y, width: s, height: shape === 'bar' ? s * 0.16 : s, filter: `blur(${blur * (0.5 + (i % 4) * 0.3)}px)`, opacity: opacity * tw, transform: `rotate(${rot}deg)`};
        if (shape === 'disc') return <div key={i} style={{...base, borderRadius: '50%', background: c}} />;
        if (shape === 'bar') return <div key={i} style={{...base, background: c}} />;
        return <div key={i} style={{...base, background: c, clipPath: 'polygon(50% 0, 100% 70%, 20% 100%)'}} />;
      })}
    </AbsoluteFill>
  );
};

/**
 * Radial speed streaks for one impact or reveal (4-8 frames, never held).
 *
 * Default `mode="streak"`: thin, soft streaks of light that fade in from the subject outwards, blurred along
 * the lens and screened over the picture. They read as motion in the optics, not as drawn shapes.
 * `mode="ink"` is the old look (hard solid wedges re-shuffled on twos). On footage or painted art it reads as
 * clip-art triangles (review fail F16): keep it for an all-print, all-ink passage with no figure art in frame.
 */
export const SpeedLines: React.FC<{count?: number; color?: string; inner?: number; cx?: number; cy?: number; seed?: number; hold?: number; opacity?: number; mode?: 'streak' | 'ink'}> = ({count = 70, color, inner = 0.32, cx = 0.5, cy = 0.5, seed = 3, hold = 2, opacity = 1, mode = 'streak'}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const theme = useTheme();
  const k = Math.floor(frame / hold);
  const R = Math.hypot(width, height);
  const X = cx * width;
  const Y = cy * height;
  const p = (ang: number, rad: number) => `${X + Math.cos(ang) * rad},${Y + Math.sin(ang) * rad}`;
  if (mode === 'ink') {
    return (
      <AbsoluteFill style={{pointerEvents: 'none', opacity}}>
        <svg width={width} height={height}>
          {Array.from({length: count}).map((_, i) => {
            const a = ((i + hash2(i, seed + k)) / count) * Math.PI * 2;
            const wdt = 0.004 + hash2(i, seed + k + 50) * 0.014;
            const r0 = (inner + hash2(i, seed + k + 9) * 0.25) * height;
            return <polygon key={i} points={`${p(a, r0)} ${p(a - wdt, R)} ${p(a + wdt, R)}`} fill={color ?? theme.palette.ink} />;
          })}
        </svg>
      </AbsoluteFill>
    );
  }
  const lum = (h: string) => { const [r, g, b] = hexToRgb(h); return 0.3 * r + 0.59 * g + 0.11 * b; };
  const light = color ?? (lum(theme.palette.base) > lum(theme.palette.ink) ? theme.palette.base : theme.palette.ink);
  const id = `kvs-streak-${seed}`;
  const u = height / 1080;
  return (
    <AbsoluteFill style={{pointerEvents: 'none', opacity, mixBlendMode: 'screen'}}>
      <svg width={width} height={height}>
        <defs>
          <radialGradient id={`${id}-g`} gradientUnits="userSpaceOnUse" cx={X} cy={Y} r={R * 0.75}>
            <stop offset={Math.min(0.9, (inner * height) / (R * 0.75))} stopColor="#000" />
            <stop offset="1" stopColor="#fff" />
          </radialGradient>
          <mask id={`${id}-m`}><rect width={width} height={height} fill={`url(#${id}-g)`} /></mask>
          <filter id={`${id}-b`}><feGaussianBlur stdDeviation={1.6 * u} /></filter>
        </defs>
        <g mask={`url(#${id}-m)`} filter={`url(#${id}-b)`} stroke={light} strokeLinecap="round">
          {Array.from({length: count}).map((_, i) => {
            const a = ((i + hash2(i, seed + k)) / count) * Math.PI * 2;
            const r0 = (inner + hash2(i, seed + k + 9) * 0.3) * height;
            const r1 = r0 + (0.35 + 0.65 * hash2(i, seed + k + 21)) * R;
            const [x0, y0] = p(a, r0).split(',');
            const [x1, y1] = p(a, r1).split(',');
            return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} strokeWidth={(0.8 + hash2(i, seed + k + 50) * 2.6) * u} opacity={0.25 + 0.6 * hash2(i, seed + k + 77)} />;
          })}
        </g>
      </svg>
    </AbsoluteFill>
  );
};

/**
 * Textured ground plate so no background is ever a flat fill: paper tone + ruled grid or
 * halftone fall-off + corner vignette. Mode picks the print language.
 */
export const GroundPlate: React.FC<{color?: string; ink?: string; mode?: 'grid' | 'dots' | 'lines' | 'plain'; cell?: number; vignette?: number; shift?: [number, number]}> = ({color, ink, mode = 'grid', cell = 48, vignette = 0.35, shift = [0, 0]}) => {
  const theme = useTheme();
  const c = color ?? theme.palette.base;
  const k = ink ?? theme.palette.ink;
  const pattern =
    mode === 'grid'
      ? `linear-gradient(${rgba(k, 0.09)} 1px, transparent 1px), linear-gradient(90deg, ${rgba(k, 0.09)} 1px, transparent 1px), linear-gradient(${rgba(k, 0.05)} 1px, transparent 1px), linear-gradient(90deg, ${rgba(k, 0.05)} 1px, transparent 1px)`
      : mode === 'dots'
        ? `radial-gradient(${rgba(k, 0.22)} 22%, transparent 24%)`
        : mode === 'lines'
          ? `repeating-linear-gradient(-32deg, ${rgba(k, 0.08)} 0 2px, transparent 2px ${cell / 3}px)`
          : 'none';
  const size = mode === 'grid' ? `${cell * 4}px ${cell * 4}px, ${cell * 4}px ${cell * 4}px, ${cell}px ${cell}px, ${cell}px ${cell}px` : mode === 'dots' ? `${cell / 3}px ${cell / 3}px` : undefined;
  return (
    <AbsoluteFill style={{background: c}}>
      <AbsoluteFill style={{backgroundImage: pattern, backgroundSize: size, backgroundPosition: `${shift[0]}px ${shift[1]}px`, maskImage: mode === 'dots' ? 'linear-gradient(120deg, #000 0%, transparent 55%, #000 100%)' : undefined}} />
      <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 45%, transparent 45%, ${rgba(k, vignette)} 100%)`}} />
    </AbsoluteFill>
  );
};
