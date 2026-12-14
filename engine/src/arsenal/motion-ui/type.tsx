import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {Ease, prog, speedRamp, stagger} from '../core/easing';
import {rgba, useTheme} from '../core/theme';
import {ratchet, useBeat} from '../core/beats';

let fitCtx: CanvasRenderingContext2D | null = null;
/** Font size in px at which `text` is no wider than `maxWidth` (never larger than `size`). Installed fonts only, so it is the same on every frame. */
export const fitSize = (text: string, family: string, size: number, maxWidth: number, weight: number | string = 400, tracking = 0) => {
  fitCtx = fitCtx ?? document.createElement('canvas').getContext('2d')!;
  fitCtx.font = `${weight} 1000px ${family}`;
  const em = fitCtx.measureText(text).width / 1000 + tracking * [...text].length;
  return Math.min(size, maxWidth / Math.max(em, 0.001));
};

/**
 * Depth-of-field sandwich type: the giant word that lives in Z-Mid-Behind and is PARTLY covered
 * by the hero. Rules that make it read as depth, not as a caption:
 *  - 45-80% of frame height, bleeding off at least one edge
 *  - the hero overlaps 15-45% of it (check on the contact sheet)
 *  - letters arrive staggered on an expo curve and keep drifting apart (tracking drift)
 */
export const SandwichText: React.FC<{
  text: string;
  start?: number; // local frame the word lands
  size?: number; // fraction of frame height
  x?: number; // centre, fraction of width
  y?: number; // centre, fraction of height
  font?: string;
  weight?: number;
  color?: string;
  mode?: 'solid' | 'outline' | 'split'; // split = top half solid, bottom half outline
  tracking?: number; // em
  driftTracking?: number; // extra em gained over the hold
  hold?: number; // frames of drift
  rotate?: number;
  italic?: boolean;
  blur?: number; // optical softness in px so it sits behind the hero's focus plane
  stretchY?: number;
}> = ({text, start = 0, size = 0.62, x = 0.5, y = 0.5, font, weight = 400, color, mode = 'solid', tracking = -0.02, driftTracking = 0.06, hold = 120, rotate = 0, italic = false, blur = 0, stretchY = 1}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const theme = useTheme();
  const col = color ?? theme.palette.primary;
  const fs = height * size;
  const drift = speedRamp((frame - start) / hold, {hit: 0.12, drift: 0.35});
  const chars = [...text];
  const stroke = Math.max(2, fs * 0.012);
  const styleFor = (kind: 'solid' | 'outline'): React.CSSProperties =>
    kind === 'solid' ? {color: col} : {color: 'transparent', WebkitTextStroke: `${stroke}px ${col}`};
  const row = (kind: 'solid' | 'outline', clip?: string) => (
    <div
      style={{
        position: 'absolute',
        left: width * x,
        top: height * y,
        transform: `translate(-50%, -50%) rotate(${rotate}deg) scaleY(${stretchY})`,
        fontFamily: font ?? theme.fonts.display,
        fontWeight: weight,
        fontStyle: italic ? 'italic' : 'normal',
        fontSize: fs,
        lineHeight: 0.86,
        letterSpacing: `${tracking + driftTracking * drift}em`,
        whiteSpace: 'nowrap',
        clipPath: clip,
        filter: blur ? `blur(${blur}px)` : undefined,
        ...styleFor(kind),
      }}
    >
      {chars.map((ch, i) => {
        const p = stagger(frame, i, start, 2, 16, Ease.expoOut);
        return (
          <span key={i} style={{display: 'inline-block', transform: `translateY(${(1 - p) * fs * 0.9}px) scaleY(${0.4 + 0.6 * p})`, opacity: p < 0.02 ? 0 : 1, transformOrigin: '50% 100%'}}>
            {ch === ' ' ? ' ' : ch}
          </span>
        );
      })}
    </div>
  );
  if (mode === 'split')
    return (
      <AbsoluteFill>
        {row('solid', 'inset(0 0 50% 0)')}
        {row('outline', 'inset(50% 0 0 0)')}
      </AbsoluteFill>
    );
  return <AbsoluteFill>{row(mode)}</AbsoluteFill>;
};

/** Kinetic line: words rise through a mask one after another. For sub-lines, credits, callouts. */
export const KineticLine: React.FC<{
  text: string;
  start?: number;
  each?: number;
  size?: number; // px
  font?: string;
  weight?: number;
  color?: string;
  tracking?: number;
  by?: 'word' | 'char';
  style?: React.CSSProperties;
}> = ({text, start = 0, each = 2, size = 40, font, weight = 600, color, tracking = 0.08, by = 'char', style}) => {
  const frame = useCurrentFrame();
  const theme = useTheme();
  const parts = by === 'word' ? text.split(' ') : [...text];
  return (
    <div style={{fontFamily: font ?? theme.fonts.sans, fontWeight: weight, fontSize: size, letterSpacing: `${tracking}em`, color: color ?? theme.palette.ink, lineHeight: 1.1, whiteSpace: 'nowrap', ...style}}>
      {parts.map((w, i) => {
        const p = stagger(frame, i, start, each, 14, Ease.quartOut);
        return (
          <span key={i} style={{display: 'inline-block', overflow: 'hidden', verticalAlign: 'bottom'}}>
            <span style={{display: 'inline-block', transform: `translateY(${(1 - p) * 110}%)`}}>{w === ' ' ? ' ' : w}{by === 'word' && i < parts.length - 1 ? ' ' : ''}</span>
          </span>
        );
      })}
    </div>
  );
};

/**
 * Positive / negative impact title card. Full-bleed type, ground and ink swap on every flip frame
 * (hard cut), the word punches in scale on each flip. `flips` are local frames from beats.json.
 */
export const ImpactTitle: React.FC<{
  lines: string[]; // 1-3 lines, each scaled to bleed
  flips?: number[];
  start?: number;
  sub?: string;
  kicker?: string;
  font?: string;
  colors?: [string, string]; // ground, ink (first state)
  accent?: string;
  skew?: number;
  size?: number; // fraction of height per line
}> = ({lines, flips = [], start = 0, sub, kicker, font, colors, accent, skew = -6, size = 0.36}) => {
  const frame = useCurrentFrame();
  const {height} = useVideoConfig();
  const theme = useTheme();
  const P = theme.palette;
  const n = flips.filter((f) => frame >= f).length;
  const [g0, i0] = colors ?? [P.ink, P.base];
  const ground = n % 2 === 0 ? g0 : i0;
  const ink = n % 2 === 0 ? i0 : g0;
  const last = Math.max(start, ...flips.filter((f) => frame >= f), start);
  const k = 1 + 0.16 * Math.exp(-0.4 * (frame - last));
  const acc = accent ?? P.primary;
  return (
    <AbsoluteFill style={{background: ground, overflow: 'hidden'}}>
      {/* stripe field: texture so the ground is never a dead flat */}
      <AbsoluteFill style={{backgroundImage: `repeating-linear-gradient(${90 + skew}deg, ${rgba(ink, 0.07)} 0 2px, transparent 2px 14px)`}} />
      <AbsoluteFill style={{transform: `skewY(${skew}deg) scale(${k})`, justifyContent: 'center', alignItems: 'center'}}>
        {lines.map((l, i) => {
          const p = prog(frame, start + i * 2, 12, Ease.expoOut);
          return (
            <div
              key={i}
              style={{
                fontFamily: font ?? theme.fonts.display,
                fontSize: height * size,
                lineHeight: 0.88,
                color: i % 2 === 1 && n % 2 === 0 ? 'transparent' : ink,
                WebkitTextStroke: i % 2 === 1 && n % 2 === 0 ? `${Math.max(2, height * 0.004)}px ${ink}` : undefined,
                whiteSpace: 'nowrap',
                letterSpacing: '-0.01em',
                transform: `translateX(${(1 - p) * (i % 2 ? 1 : -1) * 120}%)`,
              }}
            >
              {l}
            </div>
          );
        })}
      </AbsoluteFill>
      <div style={{position: 'absolute', left: '4%', right: '4%', top: '6%', display: 'flex', justifyContent: 'space-between', fontFamily: theme.fonts.mono, fontSize: height * 0.018, letterSpacing: '0.2em', color: ink}}>
        <span>{kicker ?? ''}</span>
        <span style={{background: acc, color: ground, padding: '2px 12px'}}>{String(n + 1).padStart(2, '0')} / {String(flips.length + 1).padStart(2, '0')}</span>
      </div>
      {sub ? (
        <div style={{position: 'absolute', left: '4%', bottom: '6%', fontFamily: theme.fonts.sans, fontWeight: 700, fontSize: height * 0.034, letterSpacing: '0.3em', color: ink}}>
          <span style={{display: 'inline-block', width: height * 0.05, height: height * 0.012, background: acc, marginRight: 18}} />
          {sub}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

const bandWidth = new Map<string, number>();
const measureBand = (unit: string, font: string, size: number) => {
  const key = `${size}|${font}|${unit}`;
  let w = bandWidth.get(key);
  if (w === undefined) {
    const g = document.createElement('canvas').getContext('2d')!;
    g.font = `${size}px ${font}`;
    w = g.measureText(unit).width + unit.length * size * 0.04; // letter-spacing below
    bandWidth.set(key, w);
  }
  return w;
};
/** Endless ticker band. Position/rotation by the caller; it lurches on every beat and creeps in between (never a constant scroll). */
export const TickerBand: React.FC<{
  text: string;
  y?: number; // fraction of height
  height?: number; // px
  speed?: number; // average px per frame
  rotate?: number;
  bg?: string;
  color?: string;
  font?: string;
  reverse?: boolean;
  lurch?: number; // extra px thrown on each beat
}> = ({text, y = 0.8, height = 64, speed = 6, rotate = -4, bg, color, font, reverse = false, lurch = 40}) => {
  const theme = useTheme();
  const beat = useBeat();
  const {width} = useVideoConfig();
  const unit = `${text}  ✦  `.replace(/ /g, '\u00a0');
  const w = measureBand(unit, font ?? theme.fonts.display, height * 0.7); // the true width, so the loop has no seam
  const reps = Math.ceil((width * 1.6) / w) + 2;
  const travel = ratchet(beat, speed, lurch);
  const off = ((reverse ? travel : -travel) % w + w) % w - w;
  return (
    <div style={{position: 'absolute', left: '-30%', width: '160%', top: `${y * 100}%`, height, background: bg ?? theme.palette.ink, transform: `rotate(${rotate}deg)`, overflow: 'hidden', display: 'flex', alignItems: 'center'}}>
      <div style={{whiteSpace: 'nowrap', transform: `translateX(${off}px)`, fontFamily: font ?? theme.fonts.display, fontSize: height * 0.7, color: color ?? theme.palette.base, letterSpacing: '0.04em'}}>
        {Array.from({length: reps}).map(() => unit).join('')}
      </div>
    </div>
  );
};
