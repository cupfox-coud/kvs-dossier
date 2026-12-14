// ACT 1 chart furniture: the tinted depth chart with its soundings, isobath lines, depth tape, tide table, sonar pings.
// Everything is SVG / DOM and a pure function of the frame passed in. Owned by act-builder #1.
import React, {useMemo} from 'react';
import {AbsoluteFill} from 'remotion';
import {Ease, hash2, prog, rgba, stagger, useTheme} from '@arsenal';

const W = 1920;
const H = 1080;

/** Radius of isobath `level` at angle t: a circle bent by four harmonics shared by the whole system, so rings never cross. */
const isoRadius = (s: IsobathSystem, level: number, t: number) => {
  const [p1, p2, p3] = [1, 2, 3].map((k) => hash2(s.seed, k) * 6.28);
  const bend = 0.2 * Math.sin(2 * t + p1) + 0.11 * Math.sin(3 * t + p2 + level * 0.16) + 0.05 * Math.sin(5 * t + p3 + level * 0.45) + 0.02 * Math.sin(9 * t + level * 1.3);
  return (s.r0 + level * s.step * (1 + level * 0.035)) * (1 + bend * (s.bend ?? 1));
};
export const isoPoint = (s: IsobathSystem, level: number, t: number): [number, number] => {
  const r = isoRadius(s, level, t);
  return [s.cx + Math.cos(t) * r * (s.sx ?? 1.25), s.cy + Math.sin(t) * r * (s.sy ?? 0.9)];
};
const isobathPath = (s: IsobathSystem, level: number) => {
  const N = 180;
  let d = '';
  for (let i = 0; i < N; i++) {
    const [x, y] = isoPoint(s, level, (i / N) * Math.PI * 2);
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d + 'Z';
};

export type IsobathSystem = {cx: number; cy: number; r0: number; step: number; levels: number; seed: number; sx?: number; sy?: number; bend?: number}; // bend: 0 = ellipses, 1 = a wild coast

/** Contours as a plain line print, for the paper behind a layout. Every fourth line is heavier, every fourth one dashed. */
export const Isobaths: React.FC<{systems: IsobathSystem[]; color?: string; opacity?: number; style?: React.CSSProperties}> = ({systems, color, opacity = 1, style}) => {
  const theme = useTheme();
  const c = color ?? theme.palette.base;
  const paths = useMemo(() => systems.map((s) => Array.from({length: s.levels}, (_, i) => isobathPath(s, i))), [systems]);
  return (
    <AbsoluteFill style={{opacity, ...style}}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{overflow: 'visible'}}>
        {paths.map((sys, k) =>
          sys.map((d, i) => (
            <g key={`${k}-${i}`}>
              <path d={d} fill="none" stroke={c} strokeOpacity={i % 4 ? 0.5 : 0.9} strokeWidth={i % 4 ? 1.4 : 2.8} />
              {i % 4 === 2 ? <path d={d} pathLength={300} fill="none" stroke={theme.palette.ink} strokeWidth={2.4} strokeDasharray="1 1.4" /> : null}
            </g>
          )),
        )}
      </svg>
    </AbsoluteFill>
  );
};

/**
 * One sea floor, tinted like a depth chart: flat ink tints step by step, a drawn line between them. `sound` lists the
 * printed soundings as [x, y, value] in px; the last figure of a value hangs low, as charts print decimals.
 */
export const DepthChart: React.FC<{
  frame: number;
  start?: number;
  each?: number;
  dur?: number;
  system: IsobathSystem;
  fills?: (string | undefined)[]; // innermost first; undefined = line only
  line?: string;
  sound?: [number, number, string][];
  labels?: [number, number, string][]; // [angle, level, text]: reads along the outside of its line
}> = ({frame, start = 0, each = 4, dur = 40, system, fills = [], line, sound = [], labels = []}) => {
  const theme = useTheme();
  const c = line ?? theme.palette.base;
  const paths = useMemo(() => Array.from({length: system.levels}, (_, i) => isobathPath(system, i)), [system]);
  return (
    <AbsoluteFill>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{overflow: 'visible'}}>
        {paths
          .map((d, i) => {
            const p = stagger(frame, i, start, each, dur, Ease.expoInOut);
            if (p <= 0.001) return null;
            const s = 0.82 + 0.18 * p;
            return (
              <g key={i} transform={`translate(${system.cx} ${system.cy}) scale(${s}) translate(${-system.cx} ${-system.cy})`}>
                {fills[i] ? <path d={d} fill={fills[i]} fillOpacity={Math.min(1, p * 1.5)} /> : null}
                <path d={d} pathLength={1} fill="none" stroke={c} strokeOpacity={i % 2 ? 0.55 : 0.95} strokeWidth={i % 2 ? 1.4 : 2.6} strokeDasharray={`${p} 1`} strokeLinecap="round" />
              </g>
            );
          })
          .reverse()}
        {sound.map(([x, y, t], i) => {
          const p = prog(frame, start + 22 + i * 2, 12, Ease.expoOut);
          if (p <= 0.001) return null;
          const big = i % 3 === 0;
          const fs = big ? 25 : 18;
          return (
            <text key={i} x={x} y={y + fs * 0.35 + (1 - p) * 10} textAnchor="middle" fontFamily={theme.fonts.serif} fontStyle="italic" fontWeight={600} fontSize={fs} fill={c} fillOpacity={(big ? 0.95 : 0.75) * p}>
              {t.slice(0, -1)}
              <tspan dy={fs * 0.28} fontSize={fs * 0.66}>
                {t.slice(-1)}
              </tspan>
            </text>
          );
        })}
        {labels.map(([a, lv, t], i) => {
          const p = prog(frame, start + 20 + i * 3, 12, Ease.expoOut);
          const at = (deg: number) => isoPoint(system, lv, (deg * Math.PI) / 180);
          const [x, y] = at(a);
          const [x1, y1] = at(a + 2);
          const [x0, y0] = at(a - 2);
          let rot = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
          if (rot > 90) rot -= 180;
          if (rot < -90) rot += 180;
          const side = Math.sin((rot * Math.PI) / 180) * (x - system.cx) - Math.cos((rot * Math.PI) / 180) * (y - system.cy) > 0 ? -12 : 24;
          return (
            <text key={`${t}${i}`} transform={`translate(${x} ${y}) rotate(${rot})`} y={side} textAnchor="middle" fontFamily={theme.fonts.mono} fontWeight={600} fontSize={14} letterSpacing={3} fill={c} opacity={p}>
              {t}
            </text>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

/** Vertical depth tape (pressure-gauge ticks). `value` in metres scrolls the tape under a fixed index mark. */
export const DepthTape: React.FC<{value: number; x: number; top?: number; bottom?: number; side?: 1 | -1; pxPerM?: number; open?: number; color?: string; mark?: string}> = ({value, x, top = 130, bottom = 950, side = 1, pxPerM = 5, open = 1, color, mark}) => {
  const theme = useTheme();
  const c = color ?? theme.palette.base;
  const mid = (top + bottom) / 2;
  const half = ((bottom - top) / 2) * open;
  const m0 = Math.floor((value - half / pxPerM) / 5) * 5;
  const n = Math.ceil((half * 2) / pxPerM / 5) + 2;
  const ticks: React.ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const m = m0 + i * 5;
    const y = mid + (m - value) * pxPerM;
    if (y < mid - half || y > mid + half) continue;
    const major = m % 50 === 0;
    const mid5 = m % 25 === 0;
    ticks.push(<line key={m} x1={x} y1={y} x2={x + side * (major ? 26 : mid5 ? 15 : 8)} y2={y} stroke={c} strokeOpacity={m < 0 ? 0.25 : 0.8} strokeWidth={major ? 2 : 1} />);
    if (major && m >= 0)
      ticks.push(
        // numerals ride above their tick, so the index line never strikes through them
        <text key={`t${m}`} x={x + side * 34} y={y - 6} textAnchor={side > 0 ? 'start' : 'end'} fontFamily={theme.fonts.mono} fontSize={12} letterSpacing={1.5} fill={c} fillOpacity={0.85}>
          {String(m).padStart(4, '0')}
        </text>,
      );
  }
  return (
    <AbsoluteFill>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <line x1={x} y1={mid - half} x2={x} y2={mid + half} stroke={c} strokeWidth={1.5} strokeOpacity={0.9} />
        {ticks}
        <polygon points={`${x - side * 6},${mid} ${x - side * 22},${mid - 9} ${x - side * 22},${mid + 9}`} fill={mark ?? c} opacity={open} />
        <line x1={x - side * 4} y1={mid} x2={x + side * 64} y2={mid} stroke={mark ?? c} strokeWidth={1.5} opacity={open} />
      </svg>
    </AbsoluteFill>
  );
};

/** Sonar ping: thin concentric rings thrown from (cx, cy) on each frame in `at` (bar lines), expo out, in the lime +1. */
export const SonarPings: React.FC<{frame: number; at: number[]; cx: number; cy: number; reach?: number; life?: number; color?: string; echoes?: number; squash?: number}> = ({frame, at, cx, cy, reach = 1250, life = 56, color, echoes = 3, squash = 1}) => {
  const theme = useTheme();
  const c = color ?? theme.palette.accent;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        {at.map((t0) =>
          Array.from({length: echoes}).map((_, k) => {
            const d = frame - t0 - k * 5;
            if (d < 0 || d > life) return null;
            const p = Ease.expoOut(d / life);
            const fade = 1 - Ease.quartIn(d / life);
            const r = 14 + p * reach * (1 - k * 0.16);
            return <ellipse key={`${t0}-${k}`} cx={cx} cy={cy} rx={r} ry={r * squash} fill="none" stroke={c} strokeWidth={k === 0 ? 3.2 : 1.4} strokeOpacity={fade * (k === 0 ? 1 : 0.7)} strokeDasharray={k === 2 ? '3 9' : undefined} />;
          }),
        )}
        {at.map((t0) => {
          const d = frame - t0;
          if (d < 0 || d > 9) return null;
          return <circle key={`dot${t0}`} cx={cx} cy={cy} r={9 * (1 - Ease.quartIn(d / 9))} fill={c} />;
        })}
      </svg>
    </AbsoluteFill>
  );
};

/** Tide-table column: micro mono rows, revealed row by row. */
export const TideTable: React.FC<{frame: number; start?: number; x: number; y: number; rows?: number; color?: string; seed?: number; title?: string}> = ({frame, start = 0, x, y, rows = 9, color, seed = 4, title = 'TIDE / HW · LW'}) => {
  const theme = useTheme();
  const c = color ?? theme.palette.base;
  return (
    <div style={{position: 'absolute', left: x, top: y, fontFamily: theme.fonts.mono, fontSize: 12, letterSpacing: '0.14em', lineHeight: 1.62, color: c, whiteSpace: 'pre'}}>
      <div style={{borderBottom: `1.5px solid ${c}`, paddingBottom: 3, marginBottom: 5, opacity: prog(frame, start, 10, Ease.expoOut)}}>{title}</div>
      {Array.from({length: rows}).map((_, i) => {
        const p = stagger(frame, i, start + 4, 3, 10, Ease.expoOut);
        const hh = String(Math.floor(hash2(i, seed) * 24)).padStart(2, '0');
        const mm = String(Math.floor(hash2(i, seed + 1) * 60)).padStart(2, '0');
        const hgt = (hash2(i, seed + 2) * 3.2).toFixed(2);
        return (
          <div key={i} style={{opacity: p * (i % 2 ? 0.55 : 0.9), transform: `translateX(${(1 - p) * -18}px)`}}>
            {i % 2 ? 'LW' : 'HW'} {hh}{mm}  {hgt} m  {i % 2 ? '▽' : '△'}
          </div>
        );
      })}
    </div>
  );
};

/** Chart neat-line: double border with a graticule scale (alternating bars) and lat/long labels. */
export const NeatLine: React.FC<{frame: number; start?: number; color?: string; inset?: number; shift?: number}> = ({frame, start = 0, color, inset = 26, shift = 0}) => {
  const theme = useTheme();
  const c = color ?? theme.palette.base;
  const o = prog(frame, start, 22, Ease.expoOut);
  const m = inset;
  const seg = 48;
  const bars: React.ReactNode[] = [];
  const off = ((shift % (seg * 2)) + seg * 2) % (seg * 2);
  for (let x = m - off; x < W - m; x += seg * 2) {
    const x0 = Math.max(m, x);
    const x1 = Math.min(W - m, x + seg);
    if (x1 > x0) {
      bars.push(<rect key={`a${x}`} x={x0} y={m} width={x1 - x0} height={5} fill={c} />);
      bars.push(<rect key={`b${x}`} x={x0} y={H - m - 5} width={x1 - x0} height={5} fill={c} />);
    }
  }
  for (let y = m; y < H - m; y += seg * 2) {
    bars.push(<rect key={`c${y}`} x={m} y={y} width={5} height={Math.min(seg, H - m - y)} fill={c} />);
    bars.push(<rect key={`d${y}`} x={W - m - 5} y={y} width={5} height={Math.min(seg, H - m - y)} fill={c} />);
  }
  const lab: React.CSSProperties = {position: 'absolute', fontFamily: theme.fonts.mono, fontSize: 11, letterSpacing: '0.22em', color: c, whiteSpace: 'nowrap'};
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <rect x={m} y={m} width={W - 2 * m} height={H - 2 * m} fill="none" stroke={c} strokeWidth={1.2} strokeOpacity={0.9} />
        <rect x={m + 9} y={m + 9} width={W - 2 * m - 18} height={H - 2 * m - 18} fill="none" stroke={c} strokeWidth={0.8} strokeOpacity={0.5} />
        <g opacity={0.85}>{bars}</g>
      </svg>
      {['142°08′E', '142°10′E', '142°12′E', '142°14′E', '142°16′E'].map((t, i) => (
        <div key={t} style={{...lab, left: 250 + i * 360 - (shift % 360) * 0.2, top: 6}}>
          {t}
        </div>
      ))}
      {['11°23′N', '11°21′N', '11°19′N'].map((t, i) => (
        <div key={t} style={{...lab, left: 2, top: 200 + i * 330, transform: 'rotate(-90deg)', transformOrigin: '0 0', marginTop: 60}}>
          {t}
        </div>
      ))}
    </AbsoluteFill>
  );
};

export const hair = (c: string, a = 0.5) => rgba(c, a);
