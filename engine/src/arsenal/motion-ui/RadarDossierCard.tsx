import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {Ease, prog, speedRamp} from '../core/easing';
import {hash2} from '../core/random';
import {mix, rgba, useTheme} from '../core/theme';
import {useBeat} from '../core/beats';
import {Media, MediaSource} from '../core/Media';
import {Barcode, Chip} from './hud';
import {fitSize} from './type';

export type DossierStat = {label: string; value: number}; // value 0..1

const poly = (n: number, r: number, rot = -Math.PI / 2) => Array.from({length: n}, (_, i) => [Math.cos(rot + (i / n) * Math.PI * 2) * r, Math.sin(rot + (i / n) * Math.PI * 2) * r] as const);
const pts = (p: readonly (readonly [number, number])[]) => p.map((q) => q.join(',')).join(' ');

/**
 * High-density radar dossier card: the finale / identity card.
 * Layout is a strict grid: left rail (identity), centre (hero in a polygon window + radar),
 * right rail (data), with bleed type behind. Every block builds on its own delay and the whole
 * card flips positive/negative on `flips`. The hero slot takes a PNG cutout, a TK66 clip or a
 * live 3D node; the hero deliberately breaks out of the polygon window (sandwich inside a card).
 *
 * 16:9 columns (fractions of W): left rail 0.04-0.26, window 0.28-0.66 (7+ sides: 0.27-0.67), right rail 0.70-0.88,
 * bleed word 0.89-1. The title is fitted to the left rail and the right rail sits on its own plates, so nothing
 * meets the window or the diagonal bands.
 *
 * Nothing here is tied to a subject: sides, stats, labels, copy and colours are all props/theme.
 */
export const RadarDossierCard: React.FC<{
  hero: MediaSource;
  title: string;
  subtitle?: string;
  kicker?: string;
  code?: string; // serial / model / catalogue number
  stats: DossierStat[]; // 3..8 axes
  facts?: [string, string][]; // label / value rows
  tags?: string[];
  bleedWord?: string; // vertical giant word on the right edge
  cjk?: string; // optional CJK line
  sides?: number; // polygon window sides
  start?: number;
  flips?: number[];
  heroScale?: number;
  heroOffset?: [number, number];
  heroBehind?: React.ReactNode; // extra layer between window and hero (halo, sandwich type)
}> = ({hero, title, subtitle, kicker, code = 'KVS-000', stats, facts = [], tags = [], bleedWord, cjk, sides = 6, start = 0, flips = [], heroScale = 1, heroOffset = [0, 0], heroBehind}) => {
  const frame = useCurrentFrame();
  const {width: W, height: H} = useVideoConfig();
  const theme = useTheme();
  const beat = useBeat();
  const P = theme.palette;
  const neg = flips.filter((f) => frame >= f).length % 2 === 1;
  const ground = neg ? P.ink : P.base;
  const ink = neg ? P.base : P.ink;
  const prim = P.primary;
  const f = frame - start;
  const b = (delay: number, dur = 16) => prog(f, delay, dur, Ease.expoOut);
  const u = H / 1080;
  const cx = W * 0.47;
  const cy = H * 0.5;
  const R = H * 0.36;
  const rail = {x: W * 0.7, w: W * 0.18}; // right rail
  const titleW = W * 0.22;
  const titleSize = fitSize(title, theme.fonts.serif, 130 * u, titleW, 900, -0.01);
  const spin = speedRamp(f / 150, {hit: 0.15, drift: 0.3}) * 60 + Math.max(0, beat.beat) * 6;
  const n = stats.length;
  const radarR = 118 * u;
  const radar = (s: number) => pts(poly(n, radarR * s));
  const statPts = pts(stats.map((st, i) => {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
    const v = st.value * b(26 + i * 2, 20);
    return [Math.cos(a) * radarR * v, Math.sin(a) * radarR * v] as const;
  }));
  const mono: React.CSSProperties = {fontFamily: theme.fonts.mono, letterSpacing: '0.14em', color: ink};
  const winOpen = b(4, 22);
  const clipPoly = `polygon(${poly(sides, 50).map(([x, y]) => `${50 + x * winOpen}% ${50 + y * winOpen}%`).join(', ')})`;

  return (
    <AbsoluteFill style={{background: ground, overflow: 'hidden'}}>
      {/* ground texture + big diagonal colour fields */}
      <AbsoluteFill style={{backgroundImage: `radial-gradient(${rgba(ink, 0.2)} 20%, transparent 22%)`, backgroundSize: `${14 * u}px ${14 * u}px`, maskImage: 'linear-gradient(115deg, #000, transparent 40%, transparent 62%, #000)'}} />
      <div style={{position: 'absolute', left: -W * 0.1, top: H * 0.56, width: W * 1.2, height: H * 0.3, background: prim, transform: `rotate(-18deg) translateX(${(1 - b(0, 20)) * -W}px)`}} />
      <div style={{position: 'absolute', left: -W * 0.1, top: H * 0.2, width: W * 1.2, height: H * 0.07, background: ink, transform: `rotate(-18deg) translateX(${(1 - b(3, 20)) * W}px)`}} />

      {/* bleed word, right edge, vertical */}
      {bleedWord ? (
        <div style={{position: 'absolute', right: -H * 0.03, top: '50%', transform: `translateY(-50%) translateY(${(1 - b(6, 24)) * H}px)`, writingMode: 'vertical-rl', fontFamily: theme.fonts.display, fontSize: H * 0.3, lineHeight: 0.8, color: 'transparent', WebkitTextStroke: `${3 * u}px ${ink}`, whiteSpace: 'nowrap', letterSpacing: '0.02em'}}>
          {bleedWord}
        </div>
      ) : null}

      {/* tick ring + polygon window */}
      <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
        <g transform={`translate(${cx} ${cy})`}>
          <g transform={`rotate(${spin})`} opacity={b(2)}>
            <circle r={R * 1.14} fill="none" stroke={ink} strokeWidth={1.5 * u} strokeDasharray={`${3 * u} ${9 * u}`} />
            {Array.from({length: 90}).map((_, i) => {
              const a = (i / 90) * Math.PI * 2;
              const l = i % 5 === 0 ? 22 : 10;
              return <line key={i} x1={Math.cos(a) * R * 1.1} y1={Math.sin(a) * R * 1.1} x2={Math.cos(a) * (R * 1.1 - l * u)} y2={Math.sin(a) * (R * 1.1 - l * u)} stroke={ink} strokeWidth={(i % 15 === 0 ? 4 : 1.4) * u} />;
            })}
          </g>
          <polygon points={pts(poly(sides, R * 1.02 * winOpen))} fill={ink} />
          <polygon points={pts(poly(sides, R * 0.94 * winOpen))} fill={prim} />
          <polygon points={pts(poly(sides, R * 0.8 * winOpen))} fill={ground} />
          <polygon points={pts(poly(sides, R * 0.8 * winOpen))} fill="none" stroke={ink} strokeWidth={2 * u} />
          {poly(sides, R * 1.02 * winOpen).map(([x, y], i) => (
            <g key={i} opacity={b(14 + i)}>
              <circle cx={x} cy={y} r={9 * u} fill={ground} stroke={ink} strokeWidth={3 * u} />
              <circle cx={x} cy={y} r={3 * u} fill={i === Math.max(0, beat.beat) % sides ? P.accent : ink} />
            </g>
          ))}
        </g>
      </svg>

      {/* inside the window: texture, optional halo, then the hero breaking out of the top */}
      <div style={{position: 'absolute', left: cx - R * 0.8, top: cy - R * 0.8, width: R * 1.6, height: R * 1.6, clipPath: clipPoly, background: mix(ground, prim, 0.18)}}>
        <AbsoluteFill style={{backgroundImage: `repeating-linear-gradient(60deg, ${rgba(ink, 0.12)} 0 ${2 * u}px, transparent ${2 * u}px ${16 * u}px)`}} />
        {heroBehind}
      </div>
      <div
        style={{
          position: 'absolute',
          left: cx - R * 1.1 + heroOffset[0] * H,
          top: cy - R * 1.12 + heroOffset[1] * H,
          width: R * 2.2,
          height: R * 2.1,
          transform: `scale(${heroScale * (0.9 + 0.1 * b(10, 26)) * (1 + 0.01 * beat.pulse)}) translateY(${(1 - b(10, 26)) * 60}px)`,
          opacity: b(10, 8),
          // lower edge is cut by the window, upper body breaks out: the card's own sandwich
          clipPath: `polygon(0 0, 100% 0, 100% 62%, ${50 + 50 * 0.72}% 76%, 50% 96%, ${50 - 50 * 0.72}% 76%, 0 62%)`,
          filter: `drop-shadow(${5 * u}px ${5 * u}px 0 ${rgba(ink, 0.9)})`,
        }}
      >
        <Media source={hero} fit="contain" position="bottom" />
      </div>

      {/* left rail: identity */}
      <div style={{position: 'absolute', left: W * 0.04, top: H * 0.07, ...mono, fontSize: 17 * u, opacity: b(8)}}>
        <span style={{background: ink, color: ground, padding: `${2 * u}px ${10 * u}px`}}>{code}</span>
        <span style={{marginLeft: 14 * u}}>{kicker ?? theme.lexicon[0]}</span>
      </div>
      <div style={{position: 'absolute', left: W * 0.04, bottom: H * 0.2, transform: `translateX(${(1 - b(12, 20)) * -W * 0.4}px)`}}>
        <Chip bg={prim} color={neg ? P.ink : P.base} size={22 * u}>{subtitle ?? theme.lexicon[1 % theme.lexicon.length]}</Chip>
        <div style={{fontFamily: theme.fonts.serif, fontWeight: 900, fontSize: titleSize, lineHeight: 0.9, color: ink, letterSpacing: '-0.01em', whiteSpace: 'nowrap', marginTop: 8 * u, textShadow: `${5 * u}px ${5 * u}px 0 ${prim}`}}>{title}</div>
        {cjk ? <div style={{fontFamily: theme.fonts.cjkSerif, fontWeight: 900, fontSize: fitSize(cjk, theme.fonts.cjkSerif, 38 * u, titleW, 900, 0.3), color: ink, letterSpacing: '0.3em', whiteSpace: 'nowrap', marginTop: 10 * u}}>{cjk}</div> : null}
      </div>
      <div style={{position: 'absolute', left: W * 0.04, bottom: H * 0.075, display: 'flex', alignItems: 'flex-end', gap: 18 * u, opacity: b(22)}}>
        <Barcode width={230 * u} height={46 * u} color={ink} seed={7} />
        <div style={{...mono, fontSize: 12 * u, lineHeight: 1.5}}>
          {code} / {String(Math.floor(hash2(Math.floor(frame / 4), 3) * 9999)).padStart(4, '0')}
          <br />
          {theme.lexicon.slice(0, 3).join(' · ')}
        </div>
      </div>
      <div style={{position: 'absolute', left: W * 0.04, top: H * 0.16, display: 'flex', flexDirection: 'column', gap: 10 * u}}>
        {tags.map((t, i) => (
          <div key={i} style={{transform: `translateX(${(1 - b(16 + i * 3, 16)) * -400}px)`}}>
            <Chip bg={i % 2 ? ink : ground} color={i % 2 ? ground : ink} size={20 * u} style={{border: `${2 * u}px solid ${ink}`}}>{t}</Chip>
          </div>
        ))}
      </div>

      {/* right rail: radar + facts, each on its own plate */}
      <div style={{position: 'absolute', left: rail.x, top: H * 0.07, width: rail.w, height: 342 * u, background: ground, border: `${2.5 * u}px solid ${ink}`, opacity: b(20), clipPath: `inset(0 0 ${(1 - b(18, 20)) * 100}% 0)`}}>
        <div style={{...mono, background: ink, color: ground, fontSize: 13 * u, padding: `${4 * u}px ${10 * u}px`, display: 'flex', justifyContent: 'space-between'}}>
          <span>{theme.lexicon[1 % theme.lexicon.length]}</span>
          <span>{String(n).padStart(2, '0')}</span>
        </div>
        <svg viewBox={`${-rail.w / 2} ${-152 * u} ${rail.w} ${304 * u}`} width={rail.w} height={304 * u} style={{position: 'absolute', left: -2.5 * u, top: 30 * u, overflow: 'visible'}}>
          {[1, 0.66, 0.33].map((s) => <polygon key={s} points={radar(s)} fill={s === 1 ? rgba(ground, 0.85) : 'none'} stroke={ink} strokeWidth={(s === 1 ? 2.5 : 1) * u} />)}
          {poly(n, radarR).map(([x, y], i) => <line key={i} x1={0} y1={0} x2={x} y2={y} stroke={ink} strokeWidth={1 * u} />)}
          <polygon points={statPts} fill={rgba(prim, 0.75)} stroke={ink} strokeWidth={2.5 * u} />
          {poly(n, radarR * 1.24).map(([x, y], i) => (
            <text key={i} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontFamily={theme.fonts.sans} fontWeight={800} fontSize={15 * u} fill={ink} letterSpacing={1.5}>{stats[i].label}</text>
          ))}
        </svg>
      </div>
      <div style={{position: 'absolute', left: rail.x, bottom: H * 0.075, width: rail.w, boxSizing: 'border-box', background: ground, border: `${2.5 * u}px solid ${ink}`, padding: `${6 * u}px ${12 * u}px ${12 * u}px`, clipPath: `inset(${(1 - b(22, 20)) * 100}% 0 0 0)`}}>
        {facts.map(([k, v], i) => {
          const e = b(24 + i * 3, 16);
          return (
            <div key={i} style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderBottom: `${1.5 * u}px solid ${ink}`, padding: `${5 * u}px 0`, clipPath: `inset(0 ${(1 - e) * 100}% 0 0)`}}>
              <span style={{...mono, fontSize: 13 * u}}>{k}</span>
              <span style={{fontFamily: theme.fonts.sans, fontWeight: 800, fontSize: 24 * u, color: i === 0 ? prim : ink, letterSpacing: '0.04em', background: i === 0 ? ink : undefined, padding: i === 0 ? `0 ${8 * u}px` : undefined}}>{v}</span>
            </div>
          );
        })}
        <div style={{marginTop: 12 * u, display: 'flex', gap: 5 * u, alignItems: 'flex-end', height: 40 * u}}>
          {stats.map((st, i) => <div key={i} style={{flex: 1, height: `${st.value * 100 * b(30 + i * 2, 18)}%`, background: i === 1 ? P.accent : ink}} />)}
        </div>
      </div>
      {/* corner marks */}
      {[[0.02, 0.035], [0.98, 0.035], [0.02, 0.965], [0.98, 0.965]].map(([x, y], i) => (
        <div key={i} style={{position: 'absolute', left: W * x - 12 * u, top: H * y - 12 * u, width: 24 * u, height: 24 * u, opacity: b(i * 2)}}>
          <div style={{position: 'absolute', left: 11 * u, top: 0, width: 2 * u, height: 24 * u, background: ink}} />
          <div style={{position: 'absolute', top: 11 * u, left: 0, height: 2 * u, width: 24 * u, background: ink}} />
        </div>
      ))}
    </AbsoluteFill>
  );
};
