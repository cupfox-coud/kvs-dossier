import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {Ease, prog} from '../core/easing';
import {hash2} from '../core/random';
import {rgba, useTheme} from '../core/theme';
import {ratchet, useBeat} from '../core/beats';

/**
 * Halo / astrolabe: concentric rotating rings with tick scales and a ring of formula text.
 * Lives in Z-Mid-Behind (behind the hero's head / body) or as a floor plate (tilt it with
 * rotateX). Each ring turns at its own average rate (`spin`, deg per frame) in slam-and-creep steps and clicks a
 * notch on every beat: never a constant-speed spin.
 */
export const Halo: React.FC<{
  size?: number; // diameter as fraction of frame height
  cx?: number;
  cy?: number;
  rings?: number;
  text?: string | null; // text on the outer ring; default = theme symbols joined; null = none (e.g. when letters stand in front)
  color?: string;
  accent?: string;
  start?: number;
  tilt?: number; // deg rotateX for floor plates
  spin?: number; // base deg per frame
  fill?: string | null; // disc fill behind the rings
  ticks?: number;
}> = ({size = 0.9, cx = 0.5, cy = 0.5, rings = 4, text, color, accent, start = 0, tilt = 0, spin = 0.25, fill = null, ticks = 72}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const theme = useTheme();
  const beat = useBeat();
  const c = color ?? theme.palette.ink;
  const a = accent ?? theme.palette.accent;
  const D = height * size;
  const R = 500;
  const label = (text ?? theme.symbols.join('  ·  ')) + '  ·  ';
  const open = prog(frame, start, 26, Ease.expoOut);
  return (
    <AbsoluteFill style={{pointerEvents: 'none', perspective: tilt ? 1400 : undefined}}>
      <div style={{position: 'absolute', left: width * cx - D / 2, top: height * cy - D / 2, width: D, height: D, transform: `rotateX(${tilt}deg) scale(${0.6 + 0.4 * open})`, opacity: open}}>
        <svg viewBox="-520 -520 1040 1040" width={D} height={D} style={{overflow: 'visible'}}>
          {fill ? <circle r={R * 0.98} fill={fill} /> : null}
          {Array.from({length: rings}).map((_, i) => {
            const r = R * (1 - i * (0.72 / rings));
            const dir = i % 2 ? -1 : 1;
            const rot = dir * (ratchet(beat, spin * (1 + i * 0.6), i % 2 ? 7.5 : 3.75) + (1 - open) * 140);
            const n = Math.max(12, Math.round(ticks / (1 + i * 0.5)));
            return (
              <g key={i} transform={`rotate(${rot})`}>
                <circle r={r} fill="none" stroke={c} strokeWidth={i === 0 ? 3 : 1.5} strokeDasharray={i === 2 ? '2 10' : undefined} />
                {Array.from({length: n}).map((__, k) => {
                  const ang = (k / n) * Math.PI * 2;
                  const long = k % (i === 0 ? 6 : 4) === 0;
                  const r1 = r - (long ? 26 : 12);
                  return <line key={k} x1={Math.cos(ang) * r} y1={Math.sin(ang) * r} x2={Math.cos(ang) * r1} y2={Math.sin(ang) * r1} stroke={k === 0 ? a : c} strokeWidth={k === 0 ? 6 : long ? 2.5 : 1.2} />;
                })}
                {i === 0 ? (
                  <>
                    <path id={`kvs-halo-${Math.round(r)}`} d={`M ${-(r - 62)},0 a ${r - 62},${r - 62} 0 1,1 ${2 * (r - 62)},0 a ${r - 62},${r - 62} 0 1,1 ${-2 * (r - 62)},0`} fill="none" />
                    {text === null ? null : (
                      <text fontFamily={theme.fonts.math} fontSize={30} fill={c} letterSpacing={3}>
                        <textPath href={`#kvs-halo-${Math.round(r)}`}>{label.repeat(6).slice(0, 190)}</textPath>
                      </text>
                    )}
                  </>
                ) : null}
                {i === 1 ? <path d={`M ${r} 0 A ${r} ${r} 0 0 1 ${Math.cos(1.1) * r} ${Math.sin(1.1) * r}`} fill="none" stroke={a} strokeWidth={9} /> : null}
                {i === rings - 1 ? Array.from({length: 3}).map((__, k) => <polygon key={k} points={`0,${-r - 14} 9,${-r + 4} -9,${-r + 4}`} fill={c} transform={`rotate(${k * 120})`} />) : null}
              </g>
            );
          })}
        </svg>
      </div>
    </AbsoluteFill>
  );
};

/**
 * Tactical HUD / viewfinder for Z-Front: corner brackets, edge rulers that scroll with the
 * camera, a reticle, read-outs that tick on the beat, timecode. All numbers are seeded from the
 * frame; nothing is random at render time. Keep it thin: the HUD frames the picture, it is not it.
 */
export const TacticalHUD: React.FC<{
  color?: string;
  accent?: string;
  start?: number;
  margin?: number; // px
  labels?: string[]; // micro-copy; default = theme lexicon
  reticle?: [number, number] | null; // frame fractions
  reticleSize?: number;
  rulerShift?: number; // px, pass the camera pan so the rulers slide
  title?: string;
  dense?: boolean;
  plate?: string; // ground colour behind every read-out; use it whenever type, beams or a drifting field pass below
  values?: string[]; // the film's own number for each label, so a label that shows twice says the same thing both times
  note?: string; // bottom-right line, the story's own data. Without it the part prints the edit's bar and beat: fine in a test, not in a film
}> = ({color, accent, start = 0, margin = 44, labels, reticle = null, reticleSize = 0.16, rulerShift = 0, title, dense = true, plate, values, note}) => {
  const frame = useCurrentFrame();
  const {width, height, fps} = useVideoConfig();
  const theme = useTheme();
  const beat = useBeat();
  const c = color ?? theme.palette.base;
  const a = accent ?? theme.palette.accent;
  const words = labels ?? theme.lexicon;
  const o = prog(frame, start, 18, Ease.expoOut);
  const m = margin + (1 - o) * 60;
  const L = 54;
  const tc = (f: number) => {
    const s = Math.floor(f / fps);
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}:${String(f % fps).padStart(2, '0')}`;
  };
  const corner = (x: number, y: number, sx: number, sy: number, k: number) => (
    <path key={k} d={`M ${x} ${y + sy * L} L ${x} ${y} L ${x + sx * L} ${y}`} fill="none" stroke={c} strokeWidth={3} />
  );
  const val = (i: number) => (hash2(Math.max(0, beat.beat) + Math.floor(frame / 6), i) * 999).toFixed(1).padStart(5, '0');
  const mono: React.CSSProperties = {fontFamily: theme.fonts.mono, fontSize: 15, letterSpacing: '0.16em', color: c, position: 'absolute', whiteSpace: 'nowrap', ...(plate ? {background: plate, padding: '5px 10px', margin: '-5px -10px'} : {})};
  const rr = reticleSize * height;
  return (
    <AbsoluteFill style={{pointerEvents: 'none', opacity: o}}>
      <svg width={width} height={height}>
        {corner(m, m, 1, 1, 0)}
        {corner(width - m, m, -1, 1, 1)}
        {corner(m, height - m, 1, -1, 2)}
        {corner(width - m, height - m, -1, -1, 3)}
        {/* rulers */}
        {Array.from({length: 61}).map((_, i) => {
          const x = ((i * 32 - rulerShift) % (61 * 32) + 61 * 32) % (61 * 32);
          if (x < m + L + 20 || x > width - m - L - 20) return null;
          const long = i % 5 === 0;
          return <line key={`t${i}`} x1={x} y1={height - m} x2={x} y2={height - m - (long ? 16 : 8)} stroke={c} strokeWidth={long ? 2 : 1} />;
        })}
        {Array.from({length: 34}).map((_, i) => {
          const y = m + L + 30 + i * 24;
          if (y > height - m - L - 30) return null;
          const long = i % 5 === 0;
          return <line key={`s${i}`} x1={m} y1={y} x2={m + (long ? 16 : 8)} y2={y} stroke={c} strokeWidth={long ? 2 : 1} />;
        })}
        {reticle ? (
          <g transform={`translate(${reticle[0] * width} ${reticle[1] * height})`}>
            <g transform={`rotate(${ratchet(beat, 1.2, 45)})`}>
              <circle r={rr} fill="none" stroke={c} strokeWidth={1.5} strokeDasharray={`${rr * 0.5} ${rr * 0.28}`} />
            </g>
            <circle r={rr * (0.62 + 0.1 * beat.pulse)} fill="none" stroke={a} strokeWidth={2.5} />
            {[0, 90, 180, 270].map((d) => <line key={d} x1={rr * 0.8} y1={0} x2={rr * 1.25} y2={0} stroke={c} strokeWidth={2} transform={`rotate(${d})`} />)}
            <line x1={-10} y1={0} x2={10} y2={0} stroke={a} strokeWidth={2} />
            <line x1={0} y1={-10} x2={0} y2={10} stroke={a} strokeWidth={2} />
          </g>
        ) : null}
        {/* level bars that jump on the beat */}
        {dense
          ? Array.from({length: 14}).map((_, i) => {
              const h = 6 + hash2(Math.max(0, beat.beat) * 3 + Math.floor(frame / 3), i + 20) * 38 * (0.4 + beat.pulse * 0.6);
              return <rect key={`b${i}`} x={width - m - 20 - i * 9} y={height - m - 28 - h} width={5} height={h} fill={i === 3 ? a : c} />;
            })
          : null}
      </svg>
      <div style={{...mono, left: m + 14, top: m + 12}}>
        <span style={{background: beat.beatPhase < 0.5 ? a : 'transparent', color: beat.beatPhase < 0.5 ? theme.palette.ink : a, padding: '1px 8px', marginRight: 12}}>● REC</span>
        {title ?? words[0]} / {tc(beat.frame)}
      </div>
      <div style={{...mono, right: m + 14, top: m + 12, textAlign: 'right'}}>
        {words[1 % words.length]} {values?.[1 % words.length] ?? val(1)} &nbsp; {words[2 % words.length]} {values?.[2 % words.length] ?? val(2)}
      </div>
      {dense ? (
        <div style={{...mono, left: m + 30, bottom: m + 34, lineHeight: 1.7, fontSize: 13}}>
          {words.slice(0, 4).map((w, i) => (
            <div key={i}>
              {w.padEnd(9, '.')} {values?.[i] ?? val(i + 5)} {i === Math.max(0, beat.beat) % 4 ? '◀' : ''}
            </div>
          ))}
        </div>
      ) : null}
      <div style={{...mono, right: m + 160, bottom: m + 30, fontSize: 13}}>{note ?? <>BAR {String(Math.max(0, beat.bar) + 1).padStart(3, '0')} · BEAT {(Math.max(0, beat.beat) % 4) + 1} · {beat.sheet.bpm.toFixed(0)} BPM</>}</div>
    </AbsoluteFill>
  );
};

/** Barcode strip, seeded. */
export const Barcode: React.FC<{width?: number; height?: number; color?: string; seed?: number; style?: React.CSSProperties}> = ({width = 220, height = 42, color, seed = 1, style}) => {
  const theme = useTheme();
  const bars: React.ReactNode[] = [];
  let x = 0;
  for (let i = 0; x < width; i++) {
    const w = 1 + Math.floor(hash2(i, seed) * 4);
    if (i % 2 === 0) bars.push(<rect key={i} x={x} y={0} width={w} height={height} fill={color ?? theme.palette.ink} />);
    x += w + 1;
  }
  return <svg width={width} height={height} style={style}>{bars}</svg>;
};

/** Small tag chip. */
export const Chip: React.FC<{children: React.ReactNode; bg?: string; color?: string; size?: number; style?: React.CSSProperties; skew?: number}> = ({children, bg, color, size = 22, style, skew = -12}) => {
  const theme = useTheme();
  return (
    <div style={{display: 'inline-block', background: bg ?? theme.palette.ink, color: color ?? theme.palette.base, fontFamily: theme.fonts.sans, fontWeight: 800, fontSize: size, letterSpacing: '0.12em', padding: `${size * 0.12}px ${size * 0.6}px`, transform: `skewX(${skew}deg)`, whiteSpace: 'nowrap', ...style}}>
      <span style={{display: 'inline-block', transform: `skewX(${-skew}deg)`}}>{children}</span>
    </div>
  );
};

export const hudLine = (c: string, a = 0.5) => rgba(c, a);
