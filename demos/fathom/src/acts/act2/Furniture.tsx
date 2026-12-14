// FATHOM · ACT 2 furniture: letterbox-bar chart dressing, the soundings column, a small tracking reticle.
// Pure functions of props (the caller passes eased values); colours and fonts come from the theme.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Ease, hash2, rgba, useTheme} from '@arsenal';

const W = 1920;
const H = 1080;

/** Height in px of an arsenal <Letterbox> bar (same formula, so dressing can sit exactly on its edge). */
export const barHeight = (open: number, pulse: number, breath = 6, ratio = 2.35) => {
  const full = (H - W / ratio) / 2;
  return Math.max(0, full * open + (open > 0.05 ? breath * pulse : 0));
};
export const BAR_FULL = (H - W / 2.35) / 2;

export const Mono: React.FC<{children: React.ReactNode; style?: React.CSSProperties; size?: number; o?: number}> = ({children, style, size = 12, o = 1}) => {
  const theme = useTheme();
  return <div style={{position: 'absolute', fontFamily: theme.fonts.mono, fontSize: size, letterSpacing: '0.2em', color: theme.palette.base, whiteSpace: 'pre', lineHeight: 1.6, opacity: o, ...style}}>{children}</div>;
};

/**
 * Chart dressing printed on the two letterbox bars: faint grid, a neat-line with a tick ruler on the inner
 * edge. `top` / `bottom` children are laid out in FRAME coordinates and clipped by the bar, so a closing
 * bar reveals them.
 */
export const BarFurniture: React.FC<{h: number; shift?: number; o?: number; top?: React.ReactNode; bottom?: React.ReactNode}> = ({h, shift = 0, o = 1, top, bottom}) => {
  const theme = useTheme();
  const P = theme.palette;
  if (h < 1) return null;
  const grid = `linear-gradient(${rgba(P.base, 0.055)} 1px, transparent 1px), linear-gradient(90deg, ${rgba(P.base, 0.055)} 1px, transparent 1px)`;
  const ruler = (edge: 'top' | 'bottom'): React.CSSProperties => ({
    position: 'absolute',
    left: 0,
    right: 0,
    [edge]: 0,
    height: 9,
    backgroundImage: `repeating-linear-gradient(90deg, ${rgba(P.base, 0.55)} 0 1px, transparent 1px 24px), repeating-linear-gradient(90deg, ${rgba(P.base, 0.8)} 0 2px, transparent 2px 120px)`,
    backgroundPosition: `${-shift}px 0, ${-shift}px 0`,
    backgroundSize: 'auto 5px, auto 9px',
    backgroundRepeat: 'repeat-x',
    [edge === 'bottom' ? 'borderBottom' : 'borderTop']: `1.5px solid ${rgba(P.base, 0.7)}`,
  });
  const bar = (which: 'top' | 'bottom') => (
    <div style={{position: 'absolute', left: 0, width: W, height: h, top: which === 'top' ? 0 : H - h, overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 0, width: W, height: H, top: which === 'top' ? 0 : -(H - h), backgroundImage: grid, backgroundSize: '60px 60px', backgroundPosition: `${-shift * 0.5}px 0`}}>{which === 'top' ? top : bottom}</div>
      <div style={ruler(which === 'top' ? 'bottom' : 'top')} />
    </div>
  );
  return (
    <AbsoluteFill style={{pointerEvents: 'none', opacity: o}}>
      {bar('top')}
      {bar('bottom')}
    </AbsoluteFill>
  );
};

/** A column of chart soundings (serif italic, dropped decimal) scrolling with the depth; the nearest one is read. */
export const SoundingColumn: React.FC<{depth: number; x: number; top: number; bottom: number; step?: number; pxPerM?: number; open?: number; seed?: number}> = ({depth, x, top, bottom, step = 100, pxPerM = 0.56, open = 1, seed = 3}) => {
  const theme = useTheme();
  const P = theme.palette;
  const mid = (top + bottom) / 2;
  const half = ((bottom - top) / 2) * open;
  const k0 = Math.floor((depth - half / pxPerM) / step);
  const n = Math.ceil((half * 2) / pxPerM / step) + 2;
  const near = Math.round(depth / step);
  const items: React.ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const k = k0 + i;
    if (k < 0) continue;
    const y = mid + (k * step - depth) * pxPerM;
    const d = Math.abs(y - mid) / Math.max(1, half);
    if (d > 1) continue;
    const isNear = k === near;
    const fs = isNear ? 30 : 17;
    const jx = (hash2(k, seed) - 0.5) * 46;
    items.push(
      <g key={k}>
        <text x={x + jx} y={y + fs * 0.3} textAnchor="middle" fontFamily={theme.fonts.serif} fontStyle="italic" fontSize={fs} fill={P.base} fillOpacity={(isNear ? 1 : 0.62) * (1 - Ease.quartIn(d))}>
          {k * step}
          <tspan dy={fs * 0.28} fontSize={fs * 0.66}>
            {Math.floor(hash2(k, seed + 4) * 10)}
          </tspan>
        </text>
        {isNear ? <rect x={x + jx - 62} y={y - 1.5} width={14} height={3} fill={P.accent} /> : null}
      </g>,
    );
  }
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <line x1={x - 78} y1={mid - half} x2={x - 78} y2={mid + half} stroke={P.base} strokeOpacity={0.5} strokeWidth={1} strokeDasharray="2 7" />
        <line x1={x + 78} y1={mid - half} x2={x + 78} y2={mid + half} stroke={P.base} strokeOpacity={0.5} strokeWidth={1} strokeDasharray="2 7" />
        {items}
      </svg>
    </AbsoluteFill>
  );
};

/** Small tracking box with a leader line and a label (subject tag). `p` 0..1 = eased appearance. */
export const TrackTag: React.FC<{x: number; y: number; size?: number; p?: number; label: string; sub?: string; side?: 1 | -1; spin?: number}> = ({x, y, size = 120, p = 1, label, sub, side = 1, spin = 0}) => {
  const theme = useTheme();
  const P = theme.palette;
  if (p <= 0.001) return null;
  const s = (size / 2) * (1.5 - 0.5 * p);
  const c = 16;
  const lx = x + side * (s + 12);
  const ex = lx + side * 168 * p;
  return (
    <AbsoluteFill style={{pointerEvents: 'none', opacity: Math.min(1, p * 1.4)}}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy], i) => (
          <path key={i} d={`M ${x + sx * s} ${y + sy * (s - c)} L ${x + sx * s} ${y + sy * s} L ${x + sx * (s - c)} ${y + sy * s}`} fill="none" stroke={P.base} strokeWidth={2} />
        ))}
        <g transform={`rotate(${spin} ${x} ${y})`}>
          <circle cx={x} cy={y} r={s * 0.62} fill="none" stroke={P.base} strokeOpacity={0.55} strokeWidth={1} strokeDasharray="3 8" />
        </g>
        <path d={`M ${lx} ${y - s * 0.6} L ${lx + side * 22 * p} ${y - s - 16} L ${ex} ${y - s - 16}`} fill="none" stroke={P.base} strokeWidth={1.2} />
        <rect x={x - 2} y={y - 2} width={4} height={4} fill={P.accent} />
      </svg>
      <div style={{position: 'absolute', left: side > 0 ? lx + 28 : undefined, right: side > 0 ? undefined : W - lx + 28, top: y - s - 16, fontFamily: theme.fonts.mono, letterSpacing: '0.2em', color: P.base, whiteSpace: 'pre', textAlign: side > 0 ? 'left' : 'right'}}>
        <div style={{position: 'absolute', [side > 0 ? 'left' : 'right']: 0, bottom: 7, fontSize: 14, lineHeight: 1, fontWeight: 600}}>{label}</div>
        {sub ? <div style={{position: 'absolute', [side > 0 ? 'left' : 'right']: 0, top: 9, fontSize: 12, lineHeight: 1, opacity: 0.75}}>{sub}</div> : null}
      </div>
    </AbsoluteFill>
  );
};

/** Depth numerals with fixed-width digits (no jitter while racing). */
export const DepthFigure: React.FC<{value: number; size: number; color?: string; outline?: boolean; style?: React.CSSProperties; unit?: boolean}> = ({value, size, color, outline = false, style, unit = true}) => {
  const theme = useTheme();
  const c = color ?? theme.palette.base;
  const s = String(Math.floor(value)).padStart(4, '0');
  const stroke = Math.max(1.5, size * 0.012);
  return (
    <div style={{position: 'absolute', fontFamily: theme.fonts.display, fontSize: size, lineHeight: 0.86, whiteSpace: 'nowrap', color: outline ? 'transparent' : c, WebkitTextStroke: outline ? `${stroke}px ${c}` : undefined, ...style}}>
      {[...s].map((ch, i) => (
        <span key={i} style={{display: 'inline-block', width: '0.5em', textAlign: 'center', marginLeft: s.length > 4 && i === s.length - 3 ? '0.14em' : s.length === 4 && i === 1 ? '0.14em' : 0}}>
          {ch}
        </span>
      ))}
      {unit ? <span style={{fontFamily: theme.fonts.mono, fontSize: Math.max(12, size * 0.13), letterSpacing: '0.2em', marginLeft: '0.5em', color: c, WebkitTextStroke: '0'}}>m</span> : null}
    </div>
  );
};

/** The depth counter as a chart plate: ink ground, a ruler along its top edge that runs with the depth, a slanted end. */
export const DepthGauge: React.FC<{value: number; bar: number; left: number; bottom: number}> = ({value, bar, left, bottom}) => {
  const theme = useTheme();
  const P = theme.palette;
  const w = 512;
  const h = 150;
  const cut = 34;
  const gap = 16;
  const n = Math.floor((w - cut) / gap) + 1;
  const run = value * 0.6;
  const first = Math.floor(run / gap);
  const off = run - first * gap;
  return (
    <div style={{position: 'absolute', left, bottom, width: w, height: h}}>
      <svg width={w} height={h} style={{position: 'absolute', inset: 0}}>
        <polygon points={`0,0 ${w - cut},0 ${w},${h} 0,${h}`} fill={P.ink} />
        <line x1={0} y1={1.5} x2={w - cut} y2={1.5} stroke={P.base} strokeWidth={3} />
        {Array.from({length: n}).map((_, i) => {
          const x = i * gap - off + gap;
          if (x > w - cut) return null;
          const long = (first + i) % 5 === 0;
          return <line key={i} x1={x} y1={2} x2={x} y2={long ? 17 : 9} stroke={P.base} strokeWidth={long ? 2 : 1.2} />;
        })}
      </svg>
      <DepthFigure value={value} size={122} unit={false} style={{left: 342, top: 30, transform: 'translateX(-100%)'}} />
      <Mono style={{left: 364, top: 31}} size={14}>{`m\nP = ρgh\n${Math.floor(bar)} bar`}</Mono>
    </div>
  );
};
