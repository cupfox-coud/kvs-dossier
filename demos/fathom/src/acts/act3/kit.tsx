// FATHOM · ACT 3/4 · graphic kit: landmark aiming, type fitted to its exact ink bounds, halftone screens, print furniture.
// Everything is a pure function of its props. Owned by act-builder #3.
import React, {useId} from 'react';
import {AbsoluteFill} from 'remotion';
import {Ease, hash2, prog, rgba, useTheme} from '@arsenal';
import type {View} from './fx';

export const W = 1920;
export const H = 1080;
const RA = W / H;
export type Pt = [number, number];
export type Box = [number, number, number, number]; // x, y, w, h

// ---- landmarks, in fractions of the source picture (measured on the files) ----
export const HA = {ta: 797 / 1536, helmet: [0.5268, 0.2852] as Pt, helmetR: 0.0611, lamp: [0.8683, 0.6672] as Pt, chest: [0.522, 0.42] as Pt, mid: [0.5, 0.5] as Pt};
export const HB = {ta: 996 / 1534, helmet: [0.5778, 0.3056] as Pt, helmetR: 0.0833, lamp: [0.2293, 0.3925] as Pt, fist: [0.278, 0.185] as Pt, chest: [0.563, 0.481] as Pt, mid: [0.5, 0.5] as Pt};
/** clip_visor, source frame 40, eyes wide open. The breathing mask starts at y = 0.515: never show anything below. */
export const EYES = {ta: RA, frame: 40, right: [1221 / W, 464 / H] as Pt, left: [717 / W, 464 / H] as Pt, between: [969 / W, 440 / H] as Pt, iris: 53 / H};

/** `view` that puts the source landmark `src` on the frame point `at` (both in fractions). Same maths as the shaders' srcUv(). */
export const aim = (o: {src: Pt; at: Pt; zoom: number; rot?: number; ta: number; cover?: boolean}): Required<View> => {
  const a = o.rot ?? 0;
  const px = (o.at[0] - 0.5) * RA;
  const py = o.at[1] - 0.5;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const [sx, sy] = fitScale(o.ta, o.cover);
  return {x: (c * px + s * py) / o.zoom / RA - (o.src[0] - 0.5) / sx, y: (-s * px + c * py) / o.zoom - (o.src[1] - 0.5) / sy, zoom: o.zoom, rot: a};
};
const fitScale = (ta: number, cover?: boolean): Pt => (cover ? (RA > ta ? [1, ta / RA] : [RA / ta, 1]) : RA > ta ? [RA / ta, 1] : [1, ta / RA]);
/** Inverse of aim(): where a source landmark lands on the frame, in px. */
export const land = (v: View, src: Pt, ta: number, cover?: boolean): Pt => {
  const [sx, sy] = fitScale(ta, cover);
  const a = v.rot ?? 0;
  const px = (v.x + (src[0] - 0.5) / sx) * RA * v.zoom;
  const py = (v.y + (src[1] - 0.5) / sy) * v.zoom;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [((c * px - s * py) / RA + 0.5) * W, (s * px + c * py + 0.5) * H];
};

// ---- type ----
type Ink = {l: number; r: number; a: number; d: number; x: number[]; xk: number[]}; // x = pen positions without pair kerning, xk = with it
let ctx: CanvasRenderingContext2D | null = null;
const inks = new Map<string, Ink>();
/** Ink bounds and pen positions of a string at 1000 px. Installed fonts only, so the answer is the same on every frame. */
export const inkOf = (text: string, family: string, weight: number | string = 400, track = 0, italic = false): Ink => {
  const key = `${text}|${family}|${weight}|${track}|${italic}`;
  const hit = inks.get(key);
  if (hit) return hit;
  ctx = ctx ?? document.createElement('canvas').getContext('2d')!;
  ctx.font = `${italic ? 'italic ' : ''}${weight} 1000px ${family}`;
  (ctx as unknown as {letterSpacing: string}).letterSpacing = `${track * 1000}px`;
  const m = ctx.measureText(text);
  const chars = [...text];
  const x = chars.map((_, i) => ctx!.measureText(chars.slice(0, i).join('')).width);
  const xk = chars.map((c, i) => ctx!.measureText(chars.slice(0, i + 1).join('')).width - ctx!.measureText(c).width);
  const out = {l: m.actualBoundingBoxLeft, r: m.actualBoundingBoxRight, a: m.actualBoundingBoxAscent, d: m.actualBoundingBoxDescent, x, xk};
  inks.set(key, out);
  return out;
};

export type CharFx = {x?: number; y?: number; sx?: number; sy?: number; rot?: number; o?: number; fill?: string; stroke?: string};
export type BigProps = {
  text: string;
  /** Target rectangle of the INK (not the line box). w = null keeps natural proportions; `align` then places it at x. */
  box: [number, number, number | null, number];
  align?: 'l' | 'c' | 'r';
  font?: string;
  weight?: number | string;
  italic?: boolean;
  fill?: string;
  stroke?: string;
  sw?: number; // stroke px on screen
  track?: number; // em
  opacity?: number;
  /** Pair kerning, as the font sets it. Needed wherever a BigClip of the same word has to match. */
  kern?: boolean;
  /** Per-letter offsets in px (x, y) and scales about the letter's own base line. */
  char?: (i: number, n: number) => CharFx | undefined;
  clipPath?: string;
};
/** Width in px that a string takes at ink height h. */
export const widthAt = (text: string, h: number, family: string, weight: number | string = 400, track = 0) => {
  const k = inkOf(text, family, weight, track);
  return ((k.l + k.r) * h) / (k.a + k.d);
};
/** SVG group: a word that fills a rectangle to the pixel. Use inside an <svg viewBox="0 0 1920 1080">. */
export const Big: React.FC<BigProps> = ({text, box, align = 'l', font, weight = 400, italic = false, fill, stroke, sw = 4, track = 0, opacity = 1, kern = false, char, clipPath}) => {
  const theme = useTheme();
  const fam = font ?? theme.fonts.display;
  const k = inkOf(text, fam, weight, track, italic);
  const sy = box[3] / (k.a + k.d);
  const sx = box[2] === null ? sy : box[2] / (k.l + k.r);
  const w = (k.l + k.r) * sx;
  const x0 = align === 'l' ? box[0] : align === 'c' ? box[0] - w / 2 : box[0] - w;
  const X = x0 + k.l * sx;
  const Y = box[1] + k.a * sy;
  const chars = [...text];
  const n = chars.length;
  const base = {fontFamily: fam, fontWeight: weight, fontStyle: italic ? ('italic' as const) : ('normal' as const), fontSize: 1000};
  const strokeW = sw / Math.sqrt(sx * sy);
  const col = fill ?? (stroke ? 'none' : theme.palette.ink);
  return (
    <g transform={`translate(${X} ${Y}) scale(${sx} ${sy})`} opacity={opacity} clipPath={clipPath}>
      {chars.map((ch, i) => {
        if (ch === ' ') return null;
        const c = char?.(i, n) ?? {};
        if (c.o !== undefined && c.o <= 0.001) return null;
        return (
          <text key={i} {...base} fill={c.fill ?? col} stroke={c.stroke ?? stroke ?? 'none'} strokeWidth={c.stroke ?? stroke ? strokeW : 0} strokeLinejoin="miter" opacity={c.o ?? 1} transform={`translate(${(kern ? k.xk : k.x)[i] + (c.x ?? 0) / sx} ${(c.y ?? 0) / sy}) rotate(${c.rot ?? 0}) scale(${c.sx ?? 1} ${c.sy ?? 1})`}>
            {ch}
          </text>
        );
      })}
    </g>
  );
};
/** The same fitted word as a clip shape (for pictures or patterns inside letters). */
export const BigClip: React.FC<BigProps & {id: string; dx?: number; dy?: number}> = ({id, text, box, align = 'l', font, weight = 400, track = 0, dx = 0, dy = 0}) => {
  const theme = useTheme();
  const fam = font ?? theme.fonts.display;
  const k = inkOf(text, fam, weight, track);
  const sy = box[3] / (k.a + k.d);
  const sx = box[2] === null ? sy : box[2] / (k.l + k.r);
  const w = (k.l + k.r) * sx;
  const x0 = align === 'l' ? box[0] : align === 'c' ? box[0] - w / 2 : box[0] - w;
  return (
    <clipPath id={id} clipPathUnits="userSpaceOnUse">
      <text fontFamily={fam} fontWeight={weight} fontSize={1000} letterSpacing={track * 1000} transform={`translate(${x0 + k.l * sx + dx} ${box[1] + k.a * sy + dy}) scale(${sx} ${sy})`}>
        {text}
      </text>
    </clipPath>
  );
};

/** Full-frame SVG layer. */
export const Svg: React.FC<{children: React.ReactNode; style?: React.CSSProperties}> = ({children, style}) => (
  <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', ...style}}>
    {children}
  </svg>
);

/** Micro type in the instrument's mono. `at` is the top-left (or top-right with `right`) in px. */
export const Mono: React.FC<{children: React.ReactNode; at?: Pt; right?: boolean; size?: number; color?: string; track?: number; lh?: number; weight?: number; style?: React.CSSProperties}> = ({children, at, right, size = 13, color, track = 0.18, lh = 1.6, weight = 500, style}) => {
  const theme = useTheme();
  return (
    <div style={{position: 'absolute', ...(at ? (right ? {right: W - at[0], top: at[1], textAlign: 'right'} : {left: at[0], top: at[1]}) : {}), fontFamily: theme.fonts.mono, fontWeight: weight, fontSize: size, letterSpacing: `${track}em`, lineHeight: lh, color: color ?? theme.palette.base, whiteSpace: 'pre', ...style}}>{children}</div>
  );
};

// ---- screens ----
/** One path holding a rotated halftone screen. `tone(x, y)` is ink coverage 0..1 at that point. */
export const dotPath = (o: {box: Box; cell: number; ang?: number; tone: (x: number, y: number) => number; max?: number}) => {
  const [x0, y0, w, h] = o.box;
  const a = o.ang ?? Math.PI / 4;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const cx = x0 + w / 2;
  const cy = y0 + h / 2;
  const R = Math.hypot(w, h) / 2 + o.cell;
  const n = Math.ceil(R / o.cell);
  let d = '';
  for (let j = -n; j <= n; j++)
    for (let i = -n; i <= n; i++) {
      const u = i * o.cell;
      const v = j * o.cell;
      const x = cx + u * c - v * s;
      const y = cy + u * s + v * c;
      if (x < x0 - o.cell || x > x0 + w + o.cell || y < y0 - o.cell || y > y0 + h + o.cell) continue;
      const k = Math.min(1, o.tone(x, y));
      if (k < 0.015) continue;
      const r = o.cell * (o.max ?? 0.74) * Math.sqrt(k);
      d += `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2 * r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-2 * r).toFixed(1)} 0`;
    }
  return d;
};

/** Triangle wedges from a point: beams, rays, impact bursts. Angles in degrees, seeded widths. */
export const rays = (cx: number, cy: number, r0: number, r1: number, n: number, seed: number, width = [0.6, 2.6], from = 0, to = 360) => {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = ((from + ((i + 0.15 + hash2(i, seed) * 0.7) / n) * (to - from)) * Math.PI) / 180;
    const hw = ((width[0] + hash2(i, seed + 7) * (width[1] - width[0])) * Math.PI) / 360;
    const q = r0 * (1 + hash2(i, seed + 3) * 0.7);
    d += `M${(cx + Math.cos(a) * q).toFixed(1)} ${(cy + Math.sin(a) * q).toFixed(1)}L${(cx + Math.cos(a - hw) * r1).toFixed(1)} ${(cy + Math.sin(a - hw) * r1).toFixed(1)}L${(cx + Math.cos(a + hw) * r1).toFixed(1)} ${(cy + Math.sin(a + hw) * r1).toFixed(1)}Z`;
  }
  return d;
};

/** Ruler ticks along a line. */
export const Ticks: React.FC<{x: number; y: number; len: number; step: number; vertical?: boolean; color: string; major?: number; size?: Pt; shift?: number; sw?: number}> = ({x, y, len, step, vertical, color, major = 5, size = [8, 18], shift = 0, sw = 1.4}) => {
  const n = Math.floor(len / step) + 2;
  const out: React.ReactNode[] = [];
  const s0 = ((shift % (step * major)) + step * major) % (step * major);
  for (let i = -major; i < n + major; i++) {
    const p = i * step - s0;
    if (p < 0 || p > len) continue;
    const big = ((i % major) + major) % major === 0;
    const l = big ? size[1] : size[0];
    out.push(vertical ? <line key={i} x1={x} y1={y + p} x2={x + l} y2={y + p} stroke={color} strokeWidth={big ? sw * 1.5 : sw} /> : <line key={i} x1={x + p} y1={y} x2={x + p} y2={y + l} stroke={color} strokeWidth={big ? sw * 1.5 : sw} />);
  }
  return <g>{out}</g>;
};

/** Degree scale round a centre, like the bearing ring of ACT 1. */
export const Scale: React.FC<{cx: number; cy: number; r: number; color: string; turn?: number; n?: number; inner?: number; labels?: boolean; o?: number; font?: string; sw?: number}> = ({cx, cy, r, color, turn = 0, n = 180, inner, labels = false, o = 1, font, sw = 1}) => {
  const theme = useTheme();
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${turn})`} opacity={o}>
      <circle r={r} fill="none" stroke={color} strokeWidth={1.8 * sw} />
      {inner ? <circle r={inner} fill="none" stroke={color} strokeWidth={0.9 * sw} /> : null}
      {Array.from({length: n}).map((_, i) => {
        const a = (i * 360) / n;
        const big = i % 15 === 0;
        const mid = i % 5 === 0;
        return <line key={i} x1={0} x2={0} y1={-r} y2={-r + (big ? 20 : mid ? 13 : 7)} stroke={color} strokeWidth={(big ? 2.6 : 1.1) * sw} transform={`rotate(${a})`} />;
      })}
      {labels
        ? Array.from({length: 12}).map((_, i) => (
            <text key={i} transform={`rotate(${i * 30})`} y={-r + 40} textAnchor="middle" fontFamily={font ?? theme.fonts.mono} fontSize={14} fontWeight={600} letterSpacing={2} fill={color}>
              {String(i * 30).padStart(3, '0')}
            </text>
          ))
        : null}
    </g>
  );
};

/** Printer's register mark. */
export const Reg: React.FC<{x: number; y: number; r?: number; color: string; sw?: number}> = ({x, y, r = 11, color, sw = 1.5}) => (
  <g transform={`translate(${x} ${y})`} stroke={color} strokeWidth={sw} fill="none">
    <circle r={r * 0.62} />
    <line x1={-r * 1.5} x2={r * 1.5} y1={0} y2={0} />
    <line y1={-r * 1.5} y2={r * 1.5} x1={0} x2={0} />
  </g>
);

/** Print control strip: patches of the film's inks. */
export const InkBar: React.FC<{x: number; y: number; s?: number; vertical?: boolean; colors: string[]; stroke?: string}> = ({x, y, s = 16, vertical, colors, stroke}) => (
  <g>
    {colors.map((c, i) => (
      <rect key={i} x={vertical ? x : x + i * s} y={vertical ? y + i * s : y} width={s} height={s} fill={c} stroke={stroke} strokeWidth={stroke ? 1 : 0} />
    ))}
  </g>
);

/** The sheet edge shared by every designed still of the run: hairline frame, corner registers, sheet counter. */
export const SheetEdge: React.FC<{color: string; plate: string; n: number; total: number; mark: string; label: string; k?: number; right?: string}> = ({color, plate, n, total, mark, label, k = 0, right}) => {
  const m = 28;
  const tag: React.CSSProperties = {background: plate, padding: '3px 12px 3px 10px', border: `1.4px solid ${color}`};
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <Svg>
        <rect x={m} y={m} width={W - 2 * m} height={H - 2 * m} fill="none" stroke={color} strokeWidth={1.4} />
        {[[m, m], [W - m, m], [m, H - m], [W - m, H - m]].map(([x, y], i) => (
          <Reg key={i} x={x} y={y} color={color} r={9} />
        ))}
        <rect x={W / 2 - (total * 30) / 2 - 8} y={m - 9} width={total * 30 + 8} height={18} fill={plate} />
        {Array.from({length: total}).map((_, i) => (
          <rect key={i} x={W / 2 - (total * 30) / 2 + i * 30} y={m - 4} width={22} height={8} fill={i <= n ? mark : 'none'} stroke={color} strokeWidth={1.2} />
        ))}
      </Svg>
      <Mono at={[54, 50]} size={13} color={color} style={{...tag, transform: `translateX(${-k * 24}px)`}}>{`ECHO ${String(n + 1).padStart(2, '0')}/${String(total).padStart(2, '0')}  ${label}`}</Mono>
      {right ? (
        <Mono at={[W - 54, 50]} right size={13} color={color} style={{...tag, transform: `translateX(${k * 24}px)`}}>
          {right}
        </Mono>
      ) : null}
    </AbsoluteFill>
  );
};

/** Callout: dot, dog-leg leader, label block. Draws on with `p`. `plate` = ground colour: breaks the drawing under the words, as a dimension does. */
export const Callout: React.FC<{from: Pt; to: Pt; end: number; color: string; p?: number; title: string; sub?: string; size?: number; plate?: string}> = ({from, to, end, color, p = 1, title, sub, size = 15, plate}) => {
  const theme = useTheme();
  const tw = (inkOf(title, theme.fonts.sans, 700, 0.1 / 1.35).r * size * 1.35) / 1000;
  const sw = sub ? (inkOf(sub, theme.fonts.mono, 500, 0.12 / 0.82).r * size * 0.82) / 1000 : 0;
  const pw = Math.max(tw, sw) + 18;
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]) + Math.abs(end);
  const dir = Math.sign(end) || 1;
  return (
    <g>
      {plate ? <rect x={dir > 0 ? to[0] + end - pw + 8 : to[0] + end - 10} y={to[1] - 14 - size * 1.2} width={pw} height={14 + size * (sub ? 2.9 : 1.5)} fill={plate} opacity={p} /> : null}
      <circle cx={from[0]} cy={from[1]} r={5.5 * p} fill={color} />
      <circle cx={from[0]} cy={from[1]} r={12 * p} fill="none" stroke={color} strokeWidth={1.2} />
      <path d={`M${from[0]} ${from[1]}L${to[0]} ${to[1]}h${end}`} fill="none" stroke={color} strokeWidth={1.5} strokeDasharray={`${len * p} ${len}`} />
      <text x={to[0] + end + dir * 0} y={to[1] - 9} textAnchor={dir > 0 ? 'end' : 'start'} fontFamily={theme.fonts.sans} fontWeight={700} fontSize={size * 1.35} letterSpacing={size * 0.1} fill={color} opacity={p}>
        {title}
      </text>
      {sub ? (
        <text x={to[0] + end} y={to[1] + size * 1.2} textAnchor={dir > 0 ? 'end' : 'start'} fontFamily={theme.fonts.mono} fontWeight={500} fontSize={size * 0.82} letterSpacing={size * 0.12} fill={color} opacity={p}>
          {sub}
        </text>
      ) : null}
    </g>
  );
};

/** Marine snow: small soft flecks at three depths, seeded, sinking past a rising camera. */
export const Snow: React.FC<{f: number; n?: number; seed?: number; color: string; rise?: number; pan?: number; big?: boolean}> = ({f, n = 70, seed = 5, color, rise = 1, pan = 0, big = true}) => (
  <AbsoluteFill style={{pointerEvents: 'none', overflow: 'hidden'}}>
    {Array.from({length: n}).map((_, i) => {
      const z = hash2(i, seed + 2); // 0 far, 1 near
      const near = z > 0.93 && big;
      const s = near ? 26 + hash2(i, seed + 3) * 40 : 1.6 + z * z * 7;
      const sp = 0.25 + z * z * 2.6;
      const x = ((((hash2(i, seed) * 1.2 * W + Math.sin(f / 34 + i) * 10 * z - pan * sp) % (W * 1.2)) + W * 1.2) % (W * 1.2)) - W * 0.1;
      const y = ((((hash2(i, seed + 1) * 1.2 * H - f * rise * sp) % (H * 1.2)) + H * 1.2) % (H * 1.2)) - H * 0.1;
      return <div key={i} style={{position: 'absolute', left: x, top: y, width: s, height: s * (near ? 1 : 0.8), borderRadius: '50%', background: color, opacity: near ? 0.16 : 0.25 + 0.5 * hash2(i, seed + 4), filter: near ? 'blur(9px)' : s > 5 ? 'blur(1.4px)' : undefined}} />;
    })}
  </AbsoluteFill>
);

/** Large out-of-focus notation between the lens and the picture: placed by hand, parallax by `z`. */
export const Occluders: React.FC<{items: {t: string; x: number; y: number; size: number; z: number; blur?: number; rot?: number; o?: number}[]; pan: number; lift?: number; color: string}> = ({items, pan, lift = 0, color}) => {
  const theme = useTheme();
  return (
    <AbsoluteFill style={{pointerEvents: 'none', overflow: 'hidden'}}>
      {items.map((it, i) => (
        <div key={i} style={{position: 'absolute', left: it.x - pan * it.z, top: it.y - lift * it.z, transform: `translate(-50%, -50%) rotate(${it.rot ?? 0}deg)`, fontFamily: theme.fonts.serif, fontStyle: 'italic', fontWeight: 600, fontSize: it.size, lineHeight: 1, whiteSpace: 'nowrap', color, opacity: it.o ?? 0.8, filter: `blur(${it.blur ?? 5}px)`}}>
          {it.t}
        </div>
      ))}
    </AbsoluteFill>
  );
};

/** Act-wide chart border (quiet version of the ACT 1 neat-line): graticule bars that slide with the camera. */
export const Border: React.FC<{color: string; shift?: number; o?: number; inset?: number; labels?: boolean}> = ({color, shift = 0, o = 1, inset = 26, labels = true}) => {
  const id = useId().replace(/:/g, '');
  const m = inset;
  const s = 96;
  const x = ((shift % s) + s) % s;
  return (
    <AbsoluteFill style={{pointerEvents: 'none', opacity: o}}>
      <Svg>
        <defs>
          <pattern id={`h${id}`} width={s} height={5} patternUnits="userSpaceOnUse" patternTransform={`translate(${m - x} ${m})`}>
            <rect width={s / 2} height={5} fill={color} />
          </pattern>
          <pattern id={`v${id}`} width={5} height={s} patternUnits="userSpaceOnUse" patternTransform={`translate(${m} ${m})`}>
            <rect width={5} height={s / 2} fill={color} />
          </pattern>
          <pattern id={`g${id}`} width={s} height={5} patternUnits="userSpaceOnUse" patternTransform={`translate(${m - x} ${H - m - 5})`}>
            <rect width={s / 2} height={5} fill={color} />
          </pattern>
          <pattern id={`w${id}`} width={5} height={s} patternUnits="userSpaceOnUse" patternTransform={`translate(${W - m - 5} ${m})`}>
            <rect width={5} height={s / 2} fill={color} />
          </pattern>
        </defs>
        <rect x={m} y={m} width={W - 2 * m} height={H - 2 * m} fill="none" stroke={color} strokeWidth={1.2} />
        <rect x={m + 9} y={m + 9} width={W - 2 * m - 18} height={H - 2 * m - 18} fill="none" stroke={color} strokeWidth={0.8} strokeOpacity={0.55} />
        <rect x={m} y={m} width={W - 2 * m} height={5} fill={`url(#h${id})`} />
        <rect x={m} y={H - m - 5} width={W - 2 * m} height={5} fill={`url(#g${id})`} />
        <rect x={m} y={m} width={5} height={H - 2 * m} fill={`url(#v${id})`} />
        <rect x={W - m - 5} y={m} width={5} height={H - 2 * m} fill={`url(#w${id})`} />
      </Svg>
      {labels
        ? ['142°08′E', '142°10′E', '142°12′E', '142°14′E', '142°16′E'].map((t, i) => (
            <Mono key={t} at={[250 + i * 360, 4]} size={11} color={color} track={0.22}>
              {t}
            </Mono>
          ))
        : null}
    </AbsoluteFill>
  );
};

/** Ink halftone fall-off toward the frame edge (house finish, used on dark shots only). */
export const EdgeScreen: React.FC<{o?: number}> = ({o = 0.9}) => {
  const c = rgba(useTheme().palette.ink, o);
  const mask = 'radial-gradient(ellipse 80% 80% at 50% 50%, transparent 66%, #000 104%)';
  return <AbsoluteFill style={{backgroundImage: `radial-gradient(${c} 34%, transparent 36%)`, backgroundSize: '7px 7px', maskImage: mask, WebkitMaskImage: mask, pointerEvents: 'none'}} />;
};

/** 1 on the hit, exponential settle. */
export const env = (f: number, hits: number[], decay = 0.45) => hits.reduce((v, h) => (f >= h ? Math.max(v, Math.exp(-decay * (f - h))) : v), 0);
/** Text that types on by characters (deterministic, whole block keeps its width). */
export const typed = (s: string, f: number, start: number, perFrame = 2.4) => s.slice(0, Math.max(0, Math.floor((f - start) * perFrame)));
export const appear = (f: number, start: number, dur = 10) => prog(f, start, dur, Ease.expoOut);
