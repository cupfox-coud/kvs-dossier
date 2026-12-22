import React from 'react';
import {AbsoluteFill, Img, useCurrentFrame, useVideoConfig} from 'remotion';
import {resolveSrc} from '../core/Media';
import {hexToRgb, mix, Palette, rgba, useTheme} from '../core/theme';
import {Ease, prog} from '../core/easing';
import {hash2, rng} from '../core/random';

/**
 * PosterFlashRun : a flash run in which every cut is a finished poster, not a filter on a bare ground.
 *
 * Eight complete compositions. Each one brings its own ground texture, colour layers, type and furniture,
 * prints in the film's 3+1 palette only, and keeps the face readable: every print look is a tone map of
 * the art (a gradient map over its luminance, lifted first), with dots, lines or pixels laid over it as
 * texture. No look reduces a face to a black blob or a blind mosaic; no cut stands on plain white or black.
 *
 *   magazine_collage   warm paper, sawtooth star and colour blocks, halftone figure, torn title, slipped plate
 *   blueprint_plate    drafting sheet: double grid, golden arcs, two-weight linework over a tone wash, sprockets, dimensions
 *   film_contact       35 mm contact strip: three frames of the same moment, sprocket holes, frame numbers, torn labels
 *   halftone_marquee   two-ink Ben-Day figure on a full colour ground, scan tears, slanted running bands
 *   tactical_hud_nv    night-vision grade over the scene, trackers and lead lines at the edges (never on the face), telemetry
 *   pixel_rpg_boss     8-bit boss screen: gradient sky and pixel skyline, dithered 5-colour portrait, boss bar, LV
 *   editorial_poster   full-bleed colour, giant tight serif word behind a clear figure, fine scan texture
 *   prism_fragment     the figure cut into refracting facets, some printed negative, bright facet edges
 *
 * `hero` is a cutout PNG (Role A), `scene` a full-frame still (a clip's first frame). `focus` says where the
 * face is inside the cutout (fractions of the image): posters frame the bust round it.
 */
export type PosterName =
  | 'magazine_collage' | 'blueprint_plate' | 'film_contact' | 'halftone_marquee'
  | 'tactical_hud_nv' | 'pixel_rpg_boss' | 'editorial_poster' | 'prism_fragment';

export const POSTERS: PosterName[] = ['magazine_collage', 'blueprint_plate', 'film_contact', 'halftone_marquee', 'tactical_hud_nv', 'pixel_rpg_boss', 'editorial_poster', 'prism_fragment'];

export type PosterCopy = {title?: string; cjk?: string; sub?: string; code?: string; lines?: string[]};
export type PosterArt = {hero: string; scene?: string; focus?: {x: number; y: number}};

type Ctx = PosterArt & {t: number; P: Palette; F: ReturnType<typeof useTheme>['fonts']; C: Required<PosterCopy>; W: number; H: number; u: number; id: string; seed: number};

const sat = (hex: string) => {
  const [r, g, b] = hexToRgb(hex);
  return Math.max(r, g, b) - Math.min(r, g, b);
};
const LUMA = '0.3 0.59 0.11 0 0  0.3 0.59 0.11 0 0  0.3 0.59 0.11 0 0  0 0 0 1 0';
const table = (stops: string[], ch: 0 | 1 | 2) => stops.map((s) => hexToRgb(s)[ch].toFixed(4)).join(' ');

/** Luminance of the art, lifted (`gain`, `gamma` < 1 opens dark art), then printed through a colour ramp. Alpha is kept. */
const ToneMap: React.FC<{stops: string[]; gain?: number; gamma?: number; input?: string; result?: string}> = ({stops, gain = 1, gamma = 1, input = 'SourceGraphic', result}) => (
  <>
    <feColorMatrix in={input} type="matrix" values={LUMA} />
    <feComponentTransfer>
      <feFuncR type="gamma" amplitude={gain} exponent={gamma} offset={0} />
      <feFuncG type="gamma" amplitude={gain} exponent={gamma} offset={0} />
      <feFuncB type="gamma" amplitude={gain} exponent={gamma} offset={0} />
    </feComponentTransfer>
    <feComponentTransfer result={result}>
      <feFuncR type="table" tableValues={table(stops, 0)} />
      <feFuncG type="table" tableValues={table(stops, 1)} />
      <feFuncB type="table" tableValues={table(stops, 2)} />
    </feComponentTransfer>
  </>
);

const Defs: React.FC<{children: React.ReactNode}> = ({children}) => (
  <svg width="0" height="0" style={{position: 'absolute'}}>
    <defs>{children}</defs>
  </svg>
);

/** Plain tone map as a filter. */
const FTone: React.FC<{id: string; stops: string[]; gain?: number; gamma?: number}> = ({id, ...p}) => (
  <filter id={id} colorInterpolationFilters="sRGB">
    <ToneMap {...p} />
  </filter>
);

/**
 * Halftone that keeps the face: dots whose size follows the tone, mixed with the continuous tone itself
 * (`keep` 0..1), then printed through the ramp. `cell` = dot pitch in px.
 */
const FHalftone: React.FC<{id: string; stops: string[]; cell?: number; keep?: number; gain?: number; gamma?: number}> = ({id, stops, cell = 9, keep = 0.42, gain = 1.25, gamma = 0.8}) => (
  <filter id={id} colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
    <feColorMatrix in="SourceGraphic" type="matrix" values={LUMA} />
    <feComponentTransfer result="L">
      <feFuncR type="gamma" amplitude={gain} exponent={gamma} offset={0} />
      <feFuncG type="gamma" amplitude={gain} exponent={gamma} offset={0} />
      <feFuncB type="gamma" amplitude={gain} exponent={gamma} offset={0} />
    </feComponentTransfer>
    <feFlood floodColor="#000" result="K" />
    <feFlood floodColor="#fff" x={cell * 0.2} y={cell * 0.2} width={cell * 0.6} height={cell * 0.6} />
    <feComposite in2="K" operator="over" width={cell} height={cell} />
    <feTile />
    <feGaussianBlur stdDeviation={cell * 0.24} result="D" />
    <feComposite in="L" in2="D" operator="arithmetic" k1="0" k2="1" k3="-0.9" k4="0.45" />
    <feComponentTransfer result="T">
      <feFuncR type="linear" slope={9} intercept={-4} />
      <feFuncG type="linear" slope={9} intercept={-4} />
      <feFuncB type="linear" slope={9} intercept={-4} />
    </feComponentTransfer>
    <feComposite in="T" in2="L" operator="arithmetic" k1="0" k2={1 - keep} k3={keep} k4="0" />
    <feComponentTransfer>
      <feFuncR type="table" tableValues={table(stops, 0)} />
      <feFuncG type="table" tableValues={table(stops, 1)} />
      <feFuncB type="table" tableValues={table(stops, 2)} />
    </feComponentTransfer>
    <feComposite in2="SourceGraphic" operator="in" />
  </filter>
);

/** Two weights of drawn line from the art's own edges (fine + bold), over nothing: lay it on a tone wash. */
const FLines: React.FC<{id: string; fine: string; bold: string; gain?: number}> = ({id, fine, bold, gain = 1.3}) => {
  const ink = (hex: string, amp: number) => {
    const [r, g, b] = hexToRgb(hex);
    return `0 0 0 0 ${r}  0 0 0 0 ${g}  0 0 0 0 ${b}  ${amp} ${amp} ${amp} 0 0`;
  };
  return (
    <filter id={id} colorInterpolationFilters="sRGB">
      <feColorMatrix in="SourceGraphic" type="matrix" values={LUMA} />
      <feComponentTransfer result="L">
        <feFuncR type="gamma" amplitude={gain} exponent={0.8} offset={0} />
        <feFuncG type="gamma" amplitude={gain} exponent={0.8} offset={0} />
        <feFuncB type="gamma" amplitude={gain} exponent={0.8} offset={0} />
      </feComponentTransfer>
      <feGaussianBlur in="L" stdDeviation="0.6" />
      <feConvolveMatrix order="3" kernelMatrix="-1 -1 -1 -1 8 -1 -1 -1 -1" preserveAlpha="true" />
      <feColorMatrix type="matrix" values={ink(fine, 1.5)} result="fine" />
      <feGaussianBlur in="L" stdDeviation="2.4" />
      <feConvolveMatrix order="3" kernelMatrix="-1 -1 -1 -1 8 -1 -1 -1 -1" preserveAlpha="true" />
      <feColorMatrix type="matrix" values={ink(bold, 3.2)} result="bold" />
      <feMerge>
        <feMergeNode in="bold" />
        <feMergeNode in="fine" />
      </feMerge>
      <feComposite in2="SourceGraphic" operator="in" />
    </filter>
  );
};

/** Pixel portrait: blocks of `cell` px, tones stepped to the ramp's colours (4-6 stops), alpha kept crisp. */
const FPixel: React.FC<{id: string; stops: string[]; cell?: number; gain?: number; gamma?: number; dither?: number}> = ({id, stops, cell = 8, gain = 1.05, gamma = 0.85, dither = 0.12}) => (
  <filter id={id} colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
    <feFlood x={cell / 2 - 0.5} y={cell / 2 - 0.5} width="1" height="1" />
    <feComposite width={cell} height={cell} />
    <feTile result="grid" />
    <feComposite in="SourceGraphic" in2="grid" operator="in" />
    <feMorphology operator="dilate" radius={cell / 2} result="px" />
    <feColorMatrix in="px" type="matrix" values={LUMA} />
    <feComponentTransfer>
      <feFuncR type="gamma" amplitude={gain} exponent={gamma} offset={0} />
      <feFuncG type="gamma" amplitude={gain} exponent={gamma} offset={0} />
      <feFuncB type="gamma" amplitude={gain} exponent={gamma} offset={0} />
    </feComponentTransfer>
    <feComponentTransfer result="tone">
      <feFuncR type="linear" slope={1} />
    </feComponentTransfer>
    {/* ordered dither: a checker of blocks nudges every other block one step up or down */}
    <feFlood floodColor="#000" result="dk" />
    <feFlood floodColor="#fff" x={0} y={0} width={cell} height={cell} result="d1" />
    <feFlood floodColor="#fff" x={cell} y={cell} width={cell} height={cell} result="d2" />
    <feMerge>
      <feMergeNode in="dk" />
      <feMergeNode in="d1" />
      <feMergeNode in="d2" />
    </feMerge>
    <feComposite in2="dk" operator="over" x={0} y={0} width={cell * 2} height={cell * 2} />
    <feTile result="chk" />
    <feComposite in="tone" in2="chk" operator="arithmetic" k1="0" k2="1" k3={dither} k4={-dither / 2} />
    <feComposite in2="px" operator="in" />
    <feComponentTransfer>
      <feFuncR type="discrete" tableValues={table(stops, 0)} />
      <feFuncG type="discrete" tableValues={table(stops, 1)} />
      <feFuncB type="discrete" tableValues={table(stops, 2)} />
      <feFuncA type="discrete" tableValues="0 1" />
    </feComponentTransfer>
  </filter>
);

/** The cutout, sized by its height (px), with its focus point (the face) landing on (x, y) of the frame. */
const Figure: React.FC<{c: Ctx; h: number; x: number; y: number; filter?: string; style?: React.CSSProperties; flip?: boolean}> = ({c, h, x, y, filter, style, flip}) => {
  const f = c.focus ?? {x: 0.5, y: 0.18};
  return (
    <Img
      src={resolveSrc(c.hero)}
      style={{position: 'absolute', left: x, top: y, height: h, width: 'auto', maxWidth: 'none', transform: `translate(${-(flip ? 1 - f.x : f.x) * 100}%, ${-f.y * 100}%)${flip ? ' scaleX(-1)' : ''}`, filter: filter ? `url(#${filter})` : undefined, ...style}}
    />
  );
};

const Paper: React.FC<{id: string; amount?: number; blend?: React.CSSProperties['mixBlendMode']}> = ({id, amount = 0.16, blend = 'multiply'}) => (
  <svg width="100%" height="100%" style={{position: 'absolute', inset: 0, mixBlendMode: blend, opacity: amount, pointerEvents: 'none'}}>
    <filter id={id}>
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" />
      <feColorMatrix type="saturate" values="0" />
    </filter>
    <rect width="100%" height="100%" filter={`url(#${id})`} />
  </svg>
);

const Sprockets: React.FC<{n: number; size: number; color: string; style: React.CSSProperties; vertical?: boolean}> = ({n, size, color, style, vertical}) => (
  <div style={{position: 'absolute', display: 'flex', flexDirection: vertical ? 'column' : 'row', justifyContent: 'space-between', ...style}}>
    {Array.from({length: n}, (_, i) => (
      <div key={i} style={{width: vertical ? size * 0.7 : size, height: vertical ? size : size * 0.7, borderRadius: size * 0.16, background: color}} />
    ))}
  </div>
);

const mono = (c: Ctx, size: number, color: string, extra: React.CSSProperties = {}): React.CSSProperties => ({fontFamily: c.F.mono, fontSize: size * c.u, color, letterSpacing: '0.08em', lineHeight: 1.35, whiteSpace: 'nowrap', ...extra});
const enter = (c: Ctx, px = 60) => (1 - prog(c.t, 0, 5, Ease.expoOut)) * px * c.u;

// ---------------------------------------------------------------- 1 magazine collage
const MagazineCollage: React.FC<{c: Ctx}> = ({c}) => {
  const {P, W, H, u, id} = c;
  const paper = mix(P.base, '#e9d9b8', 0.45);
  const hot = sat(P.accent) > sat(P.primary) ? P.accent : P.primary;
  const cool = hot === P.accent ? P.primary : P.accent;
  const star = Array.from({length: 48}, (_, i) => {
    const a = (i / 48) * Math.PI * 2;
    const r = (i % 2 ? 0.3 : 0.47 + 0.05 * hash2(i, c.seed)) * H;
    return `${W * 0.6 + Math.cos(a) * r},${H * 0.47 + Math.sin(a) * r}`;
  }).join(' ');
  const k = enter(c);
  return (
    <AbsoluteFill style={{background: paper, overflow: 'hidden'}}>
      <Defs>
        <FHalftone id={`${id}h`} stops={[P.ink, mix(P.ink, cool, 0.6), mix(paper, cool, 0.25), paper]} cell={8 * u} keep={0.5} />
        <FTone id={`${id}s`} stops={[hot, hot]} />
      </Defs>
      <div style={{position: 'absolute', left: 0, top: 0, width: W * 0.3, height: H, background: cool, transform: `translateX(${-k}px) skewX(-6deg)`, transformOrigin: 'top left'}} />
      <div style={{position: 'absolute', right: -W * 0.03, bottom: -H * 0.05, width: W * 0.34, height: H * 0.36, background: P.ink, transform: 'rotate(-4deg)'}} />
      <svg width={W} height={H} style={{position: 'absolute', transform: `rotate(${k * 0.05}deg)`}}>
        <polygon points={star} fill={hot} />
        <circle cx={W * 0.6} cy={H * 0.47} r={H * 0.22} fill="none" stroke={paper} strokeWidth={3 * u} strokeDasharray={`${10 * u} ${8 * u}`} />
      </svg>
      {/* slipped plate behind, then the halftone figure */}
      <Figure c={c} h={H * 1.5} x={W * 0.6 + 14 * u + k * 0.3} y={H * 0.36 + 8 * u} filter={`${id}s`} style={{opacity: 0.85, mixBlendMode: 'multiply'}} />
      <Figure c={c} h={H * 1.5} x={W * 0.6} y={H * 0.36} filter={`${id}h`} />
      {/* torn title: two halves of one word, slipped */}
      {[0, 1].map((i) => (
        <div key={i} style={{position: 'absolute', left: W * 0.045 + (i ? 22 * u : 0) - k, top: H * 0.56, fontFamily: c.F.display, fontSize: 250 * u, lineHeight: 0.9, color: i ? P.ink : paper, letterSpacing: '-0.02em', clipPath: i ? 'polygon(0 52%, 100% 44%, 100% 100%, 0 100%)' : 'polygon(0 0, 100% 0, 100% 44%, 0 52%)', textShadow: i ? 'none' : `${6 * u}px ${6 * u}px 0 ${P.ink}`}}>
          {c.C.title}
        </div>
      ))}
      <div style={{position: 'absolute', left: W * 0.05, top: H * 0.07, fontFamily: c.F.cjkSerif, fontWeight: 900, fontSize: 150 * u, color: P.ink, lineHeight: 1, transform: 'rotate(-5deg)'}}>{c.C.cjk}</div>
      <div style={{position: 'absolute', left: W * 0.05, top: H * 0.31, padding: `${6 * u}px ${14 * u}px`, background: P.ink, ...mono(c, 22, paper)}}>{c.C.code} · {c.C.sub}</div>
      <div style={{position: 'absolute', right: W * 0.035, bottom: H * 0.06, textAlign: 'right', ...mono(c, 20, paper)}}>{c.C.lines.slice(0, 3).map((l, i) => <div key={i}>{l}</div>)}</div>
      <Paper id={`${id}p`} amount={0.22} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 2 blueprint plate
const BlueprintPlate: React.FC<{c: Ctx}> = ({c}) => {
  const {P, W, H, u, id} = c;
  const cool = sat(P.primary) >= 0.08 ? P.primary : mix(P.primary, '#2a5d8f', 0.6);
  // a film with a cool ink of its own prints the plate in it (steel, slate, teal...); only a palette without one borrows blueprint blue
  const ground = sat(P.primary) >= 0.08 ? mix(cool, P.ink, 0.5) : mix(mix(cool, '#123a66', 0.55), P.ink, 0.35);
  const line = mix(P.base, '#dff1ff', 0.5);
  const gold = sat(P.accent) > 0.2 ? P.accent : '#e2b24a';
  const g = (step: number, a: number) => `repeating-linear-gradient(0deg, ${rgba(line, a)} 0 1px, transparent 1px ${step}px), repeating-linear-gradient(90deg, ${rgba(line, a)} 0 1px, transparent 1px ${step}px)`;
  const fx = W * 0.57;
  const fy = H * 0.4;
  const phi = 1.618;
  const k = enter(c, 40);
  return (
    <AbsoluteFill style={{background: ground, overflow: 'hidden'}}>
      <Defs>
        {/* a cyanotype under the line drawing: deep shadows, light skin, so eyes and face line read at any size; never pure line colour */}
        <FTone id={`${id}w`} stops={[mix(ground, P.ink, 0.9), mix(ground, P.ink, 0.55), mix(ground, line, 0.1), mix(ground, line, 0.5), mix(ground, line, 0.85)]} gain={1.15} gamma={1.1} />
        <FLines id={`${id}l`} fine={line} bold={line} />
      </Defs>
      <AbsoluteFill style={{background: g(24 * u, 0.1)}} />
      <AbsoluteFill style={{background: g(120 * u, 0.26)}} />
      <svg width={W} height={H} style={{position: 'absolute'}} fill="none" stroke={line} strokeWidth={1.5 * u}>
        {[H * 0.5, H * 0.5 / phi, H * 0.5 / phi / phi].map((r, i) => <circle key={i} cx={fx} cy={fy} r={r} opacity={0.5 - i * 0.08} strokeDasharray={i === 1 ? `${14 * u} ${8 * u}` : undefined} />)}
        <path d={`M ${fx - H * 0.5} ${fy} A ${H * 0.5} ${H * 0.5} 0 0 1 ${fx} ${fy - H * 0.5}`} stroke={gold} strokeWidth={3 * u} />
        <rect x={fx - H * 0.5} y={fy - H * 0.31} width={H} height={H / phi} opacity={0.4} />
        <line x1={fx} y1={0} x2={fx} y2={H} opacity={0.35} strokeDasharray={`${22 * u} ${6 * u} ${4 * u} ${6 * u}`} />
        <line x1={0} y1={fy} x2={W} y2={fy} opacity={0.35} strokeDasharray={`${22 * u} ${6 * u} ${4 * u} ${6 * u}`} />
        {/* dimension line with arrow heads */}
        <g stroke={gold} strokeWidth={2 * u}>
          <line x1={W * 0.9} y1={H * 0.1} x2={W * 0.9} y2={H * 0.9} />
          <path d={`M ${W * 0.9 - 8 * u} ${H * 0.1 + 16 * u} L ${W * 0.9} ${H * 0.1} L ${W * 0.9 + 8 * u} ${H * 0.1 + 16 * u} M ${W * 0.9 - 8 * u} ${H * 0.9 - 16 * u} L ${W * 0.9} ${H * 0.9} L ${W * 0.9 + 8 * u} ${H * 0.9 - 16 * u}`} />
          <line x1={W * 0.86} y1={H * 0.1} x2={W * 0.94} y2={H * 0.1} />
          <line x1={W * 0.86} y1={H * 0.9} x2={W * 0.94} y2={H * 0.9} />
        </g>
      </svg>
      <Figure c={c} h={H * 2.0} x={fx - k} y={fy} filter={`${id}w`} />
      <Figure c={c} h={H * 2.0} x={fx - k} y={fy} filter={`${id}l`} />
      <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: 92 * u, background: mix(ground, P.ink, 0.45), borderRight: `${2 * u}px solid ${rgba(line, 0.5)}`}} />
      <Sprockets vertical n={14} size={34 * u} color={rgba(line, 0.85)} style={{left: 32 * u, top: 30 * u, bottom: 30 * u}} />
      <div style={{position: 'absolute', left: 130 * u, top: H * 0.07, ...mono(c, 22, line)}}>
        <div style={{fontFamily: c.F.display, fontSize: 96 * u, letterSpacing: '0.02em', lineHeight: 1}}>{c.C.title}</div>
        <div style={{marginTop: 10 * u, color: gold}}>PLATE {c.C.code} · SCALE 1:1 · {c.C.sub}</div>
      </div>
      <div style={{position: 'absolute', left: 130 * u, bottom: H * 0.07, border: `${2 * u}px solid ${line}`, padding: `${12 * u}px ${18 * u}px`, ...mono(c, 20, line)}}>
        {c.C.lines.slice(0, 4).map((l, i) => <div key={i}><span style={{color: gold}}>{String(i + 1).padStart(2, '0')}</span>  {l}</div>)}
      </div>
      <div style={{position: 'absolute', left: W * 0.9 + 16 * u, top: H * 0.48, ...mono(c, 22, gold), transform: 'rotate(90deg)', transformOrigin: 'left top'}}>{c.C.lines[0] ?? c.C.sub}</div>
      <div style={{position: 'absolute', right: W * 0.035, bottom: H * 0.05, fontFamily: c.F.cjkSerif, fontWeight: 900, fontSize: 120 * u, color: rgba(line, 0.9), lineHeight: 1}}>{c.C.cjk}</div>
      <Paper id={`${id}p`} amount={0.14} blend="overlay" />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 3 film contact
const FilmContact: React.FC<{c: Ctx}> = ({c}) => {
  const {P, W, H, u, id} = c;
  const tintC = sat(P.primary) > sat(P.accent) ? P.primary : mix(P.primary, P.base, 0.2);
  const fw = W * 0.63;
  const fh = H * 0.66;
  const top = H * 0.17;
  const slide = enter(c, 140);
  const label = mix(P.base, '#ffffff', 0.5);
  return (
    <AbsoluteFill style={{background: mix(P.ink, '#000000', 0.4), overflow: 'hidden'}}>
      <Defs>
        <FTone id={`${id}t`} stops={[mix(P.ink, '#000', 0.3), mix(P.ink, tintC, 0.55), mix(tintC, P.base, 0.55), P.base]} gain={1.25} gamma={0.8} />
        <FTone id={`${id}g`} stops={[P.accent, P.accent]} />
      </Defs>
      <AbsoluteFill style={{transform: `rotate(-3.2deg) scale(1.06) translateX(${slide}px)`}}>
        <div style={{position: 'absolute', left: -W * 0.1, right: -W * 0.1, top: top - 86 * u, height: fh + 172 * u, background: mix(P.ink, P.primary, 0.12)}} />
        <Sprockets n={34} size={40 * u} color={label} style={{left: -W * 0.08, right: -W * 0.08, top: top - 66 * u}} />
        <Sprockets n={34} size={40 * u} color={label} style={{left: -W * 0.08, right: -W * 0.08, top: top + fh + 36 * u}} />
        {/* one whole frame of the roll in the middle (the figure entire, the face readable); its neighbours are slivers cut by the sheet */}
        {[0, 1, 2].map((i) => {
          const w = i === 1 ? fw : W * 0.3;
          const x = i === 0 ? -W * 0.13 : i === 1 ? W * 0.185 : W * 0.185 + fw + W * 0.012;
          return (
            <div key={i} style={{position: 'absolute', left: x, top, width: w, height: fh, overflow: 'hidden', background: mix(P.ink, tintC, 0.35), outline: `${2 * u}px solid ${rgba(P.base, 0.25)}`}}>
              {c.scene && i !== 1 ? <Img src={resolveSrc(c.scene)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: i === 0 ? '20% 50%' : '85% 50%', filter: `url(#${id}t)`, opacity: 0.8}} /> : null}
              {/* echo of the same moment a hair earlier, in the accent, then the print itself */}
              {i === 1 ? <Figure c={c} h={fh * 2.0} x={w * 0.5 + 34 * u} y={fh * 0.36} filter={`${id}g`} style={{opacity: 0.5}} /> : null}
              {i === 1 ? <Figure c={c} h={fh * 2.0} x={w * 0.5} y={fh * 0.36} filter={`${id}t`} /> : null}
              <div style={{position: 'absolute', left: 12 * u, bottom: 8 * u, ...mono(c, 20, P.accent)}}>{c.C.lines[i] ?? ''}</div>
            </div>
          );
        })}
        {[0, 1, 2].map((i) => (
          <div key={i} style={{position: 'absolute', left: (i === 0 ? W * 0.02 : i === 1 ? W * 0.2 : W * 0.2 + fw + W * 0.012), top: top - 30 * u, ...mono(c, 24, P.accent, {fontWeight: 700})}}>
            {12 + i}A ▸ &nbsp; {c.C.code}
          </div>
        ))}
      </AbsoluteFill>
      <div style={{position: 'absolute', left: W * 0.05, top: H * 0.045, background: label, padding: `${10 * u}px ${22 * u}px`, transform: 'rotate(-2deg)', clipPath: 'polygon(0 6%, 4% 0, 97% 4%, 100% 92%, 96% 100%, 2% 96%)', ...mono(c, 26, P.ink, {fontWeight: 700})}}>
        {c.C.title} — {c.C.sub}
      </div>
      <div style={{position: 'absolute', right: W * 0.05, bottom: H * 0.05, background: P.accent, padding: `${10 * u}px ${22 * u}px`, transform: 'rotate(1.5deg)', clipPath: 'polygon(1% 0, 100% 5%, 98% 100%, 0 94%)', fontFamily: c.F.cjkSerif, fontWeight: 900, fontSize: 64 * u, color: label, lineHeight: 1.1}}>
        {c.C.cjk}
      </div>
      <Paper id={`${id}p`} amount={0.2} blend="overlay" />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 4 halftone marquee
const HalftoneMarquee: React.FC<{c: Ctx}> = ({c}) => {
  const {P, W, H, u, id, t} = c;
  const hot = sat(P.accent) > sat(P.primary) ? P.accent : P.primary;
  const light = mix(P.base, '#ffffff', 0.3);
  const run = `${c.C.title} ✦ ${c.C.cjk} ✦ ${c.C.sub} ✦ `.repeat(8);
  const tears = [0.06, 0.95]; // above the head and at the hem: never across the face or the body
  return (
    <AbsoluteFill style={{background: hot, overflow: 'hidden'}}>
      <Defs>
        <FHalftone id={`${id}h`} stops={[P.ink, mix(P.ink, hot, 0.5), mix(hot, light, 0.55), light]} cell={9 * u} keep={0.6} gain={1.08} gamma={0.9} />
      </Defs>
      <AbsoluteFill style={{background: `radial-gradient(${rgba(P.ink, 0.28)} 26%, transparent 27%) 0 0 / ${18 * u}px ${18 * u}px`, opacity: 0.6}} />
      <AbsoluteFill style={{background: `radial-gradient(circle at 62% 42%, ${rgba(light, 0.45)}, transparent 55%)`}} />
      {[0, 1].map((i) => (
        <div key={i} style={{position: 'absolute', left: -W * 0.2, width: W * 1.4, top: i ? H * 0.72 : H * 0.08, height: 92 * u, background: i ? P.ink : light, transform: 'rotate(-9deg)', overflow: 'hidden', display: 'flex', alignItems: 'center'}}>
          <div style={{fontFamily: c.F.display, fontSize: 64 * u, color: i ? light : P.ink, whiteSpace: 'nowrap', transform: `translateX(${(i ? -1 : 1) * (t * 14 * u) - 400 * u}px)`}}>{run}</div>
        </div>
      ))}
      <Figure c={c} h={H * 1.6} x={W * 0.58} y={H * 0.38} filter={`${id}h`} />
      {/* scan tears: three slices of the same print, slipped sideways */}
      {tears.map((y, i) => (
        <div key={i} style={{position: 'absolute', left: 0, top: H * y, width: W, height: H * 0.035, overflow: 'hidden', transform: `translateX(${(i % 2 ? -1 : 1) * (38 + 30 * hash2(i, c.seed)) * u}px)`, background: hot}}>
          <div style={{position: 'absolute', left: 0, top: -H * y, width: W, height: H}}>
            <Figure c={c} h={H * 1.6} x={W * 0.58} y={H * 0.38} filter={`${id}h`} />
          </div>
        </div>
      ))}
      <div style={{position: 'absolute', left: W * 0.045, bottom: H * 0.1, fontFamily: c.F.cjkSerif, fontWeight: 900, fontSize: 300 * u, lineHeight: 0.95, color: light, textShadow: `${8 * u}px ${8 * u}px 0 ${P.ink}`, transform: `translateX(${-enter(c)}px)`}}>{c.C.cjk}</div>
      <div style={{position: 'absolute', left: W * 0.05, top: H * 0.3, ...mono(c, 24, P.ink, {fontWeight: 700, background: light, padding: `${6 * u}px ${14 * u}px`})}}>{c.C.code} / {c.C.lines[0] ?? ''}</div>
      <Paper id={`${id}p`} amount={0.18} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 5 tactical HUD, night vision
const TacticalHudNv: React.FC<{c: Ctx}> = ({c}) => {
  const {P, W, H, u, id, t} = c;
  const glow = mix(sat(P.primary) > 0.08 ? P.primary : '#7fd6c2', P.base, 0.35);
  const dark = mix(P.ink, '#000000', 0.45);
  const r = rng(c.seed + 5);
  const rows = Array.from({length: 13}, (_, i) => `${(c.C.lines[i % Math.max(1, c.C.lines.length)] ?? 'TRK').split(' · ')[0].toUpperCase().slice(0, 14).padEnd(14, ' ')} ${(r() * 999).toFixed(1).padStart(6, '0')}`);
  const bx = (x: number, y: number, w: number, h: number, key: string, col = glow) => (
    <g key={key} stroke={col} strokeWidth={2.5 * u} fill="none">
      {[[0, 0, 1, 1], [1, 0, -1, 1], [0, 1, 1, -1], [1, 1, -1, -1]].map(([ax, ay, sx, sy], i) => (
        <path key={i} d={`M ${x + ax * w + sx * 26 * u} ${y + ay * h} L ${x + ax * w} ${y + ay * h} L ${x + ax * w} ${y + ay * h + sy * 26 * u}`} />
      ))}
    </g>
  );
  const lock = prog(t, 0, 6, Ease.expoOut);
  return (
    <AbsoluteFill style={{background: dark, overflow: 'hidden'}}>
      <Defs>
        <FTone id={`${id}n`} stops={[dark, mix(dark, glow, 0.3), mix(glow, P.ink, 0.25), glow, mix(glow, '#ffffff', 0.85)]} gain={1.6} gamma={0.75} />
      </Defs>
      {c.scene ? <Img src={resolveSrc(c.scene)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: `url(#${id}n)`, transform: `scale(${1.08 - 0.03 * lock})`}} /> : <Figure c={c} h={H * 1.5} x={W * 0.52} y={H * 0.38} filter={`${id}n`} />}
      <AbsoluteFill style={{background: `repeating-linear-gradient(0deg, ${rgba(dark, 0.26)} 0 ${2 * u}px, transparent ${2 * u}px ${5 * u}px)`}} />
      <AbsoluteFill style={{background: `radial-gradient(ellipse 70% 70% at 50% 46%, transparent 45%, ${rgba(dark, 0.92)} 100%)`}} />
      <svg width={W} height={H} style={{position: 'absolute'}}>
        {/* trackers sit on the hands, the blade and the frame edge: never on the face */}
        {bx(W * (0.1 - 0.03 * (1 - lock)), H * 0.62, W * 0.2, H * 0.24, 'a')}
        {bx(W * 0.72, H * (0.66 + 0.03 * (1 - lock)), W * 0.17, H * 0.2, 'b', P.accent)}
        {bx(W * 0.03, H * 0.05, W * 0.94, H * 0.9, 'f', rgba(glow, 0.55))}
        <g stroke={glow} strokeWidth={1.5 * u} fill="none" opacity={0.85}>
          <path d={`M ${W * 0.2} ${H * 0.62} L ${W * 0.2} ${H * 0.42} L ${W * 0.05} ${H * 0.42}`} />
          <path d={`M ${W * 0.72} ${H * 0.76} L ${W * 0.66} ${H * 0.9} L ${W * 0.8} ${H * 0.9}`} stroke={P.accent} />
          {Array.from({length: 21}, (_, i) => <line key={i} x1={W * 0.5 + (i - 10) * 30 * u} y1={H * 0.93} x2={W * 0.5 + (i - 10) * 30 * u} y2={H * 0.93 + (i % 5 === 0 ? 20 : 10) * u} />)}
        </g>
      </svg>
      <div style={{position: 'absolute', left: W * 0.05, top: H * 0.09, ...mono(c, 21, glow)}}>
        <div style={{fontFamily: c.F.display, fontSize: 60 * u, letterSpacing: '0.06em', lineHeight: 1.1}}>{c.C.title}</div>
        {rows.slice(0, 5).map((l, i) => <div key={i} style={{whiteSpace: 'pre'}}>{l}</div>)}
      </div>
      <div style={{position: 'absolute', right: W * 0.05, top: H * 0.09, textAlign: 'right', ...mono(c, 21, glow)}}>
        <div style={{color: P.accent, fontWeight: 700}}>● REC {c.C.code}</div>
        {/* two rows only: the read-out stays in the corner and never runs down over a face */}
        {rows.slice(5, 7).map((l, i) => <div key={i} style={{whiteSpace: 'pre'}}>{l}</div>)}
      </div>
      <div style={{position: 'absolute', left: W * 0.05, top: H * 0.385, ...mono(c, 20, glow)}}>TRK-01</div>
      <div style={{position: 'absolute', left: W * 0.66, top: H * 0.905, ...mono(c, 20, P.accent)}}>TRK-02 · {c.C.cjk}</div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 6 pixel RPG boss
const PixelRpgBoss: React.FC<{c: Ctx}> = ({c}) => {
  const {P, W, H, u, id, t} = c;
  const px = Math.round(6 * u);
  const hot = sat(P.accent) > sat(P.primary) ? P.accent : P.primary;
  // the film's own inks only: no borrowed navy or pink
  const night = mix(P.ink, '#000000', 0.25);
  const dusk = mix(P.primary, P.ink, 0.3);
  const light = mix(P.base, '#ffffff', 0.4);
  const r = rng(c.seed + 21);
  const sky = [night, mix(night, dusk, 0.5), dusk, mix(dusk, light, 0.3), mix(dusk, light, 0.6)];
  const bands = sky.map((col, i) => `${col} ${i * 20}% ${(i + 1) * 20}%`).join(', ');
  const towers = Array.from({length: 26}, (_, i) => ({x: i * W / 24 - 20 * u, w: (2 + Math.floor(r() * 5)) * px * 2, h: (6 + Math.floor(r() * 16)) * px * 2}));
  const hp = 0.72 - 0.02 * Math.floor(t / 2);
  const box: React.CSSProperties = {background: night, border: `${px}px solid ${light}`, boxShadow: `0 0 0 ${px}px ${night}, inset 0 0 0 ${px / 2}px ${night}`};
  return (
    <AbsoluteFill style={{background: `linear-gradient(180deg, ${bands})`, overflow: 'hidden', imageRendering: 'pixelated'}}>
      <Defs>
        <FPixel id={`${id}x`} stops={[P.ink, mix(P.ink, dusk, 0.5), dusk, mix(dusk, light, 0.45), mix(light, hot, 0.1), light]} cell={px} />
      </Defs>
      {/* dither rows where the sky bands meet */}
      {[1, 2, 3, 4].map((i) => <div key={i} style={{position: 'absolute', left: 0, right: 0, top: H * 0.72 * (i * 0.2) - px, height: px * 2, background: `repeating-conic-gradient(${sky[i]} 0 25%, ${sky[i - 1]} 0 50%) 0 0 / ${px * 2}px ${px * 2}px`}} />)}
      <div style={{position: 'absolute', right: W * 0.14, top: H * 0.1, width: px * 18, height: px * 18, background: light, clipPath: 'polygon(25% 0, 75% 0, 75% 12%, 88% 12%, 88% 25%, 100% 25%, 100% 75%, 88% 75%, 88% 88%, 75% 88%, 75% 100%, 25% 100%, 25% 88%, 12% 88%, 12% 75%, 0 75%, 0 25%, 12% 25%, 12% 12%, 25% 12%)'}} />
      {Array.from({length: 40}, (_, i) => <div key={i} style={{position: 'absolute', left: Math.floor(r() * W / px) * px, top: Math.floor(r() * H * 0.45 / px) * px, width: px, height: px, background: light, opacity: 0.5 + 0.5 * r()}} />)}
      {towers.map((b, i) => (
        <div key={i} style={{position: 'absolute', left: Math.round(b.x / px) * px, bottom: H * 0.2, width: b.w, height: b.h, background: i % 3 ? night : mix(night, dusk, 0.35)}}>
          {Array.from({length: Math.floor(b.h / (px * 4))}, (_, k) => hash2(i, k) > 0.55 ? <div key={k} style={{position: 'absolute', left: px * (1 + (k % 2) * 2), top: px * (2 + k * 4), width: px, height: px * 2, background: hot}} /> : null)}
        </div>
      ))}
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: H * 0.2 + px, background: `repeating-linear-gradient(90deg, ${night} 0 ${px * 6}px, ${mix(night, dusk, 0.25)} ${px * 6}px ${px * 12}px)`, borderTop: `${px}px solid ${mix(dusk, light, 0.3)}`}} />
      <Figure c={c} h={H * 2.1} x={Math.round(W * 0.62 / px) * px} y={Math.round(H * 0.5 / px) * px} filter={`${id}x`} />
      {/* boss bar */}
      <div style={{position: 'absolute', left: W * 0.08, right: W * 0.08, top: H * 0.055, padding: `${px * 1.5}px ${px * 2}px`, ...box}}>
        <div style={{display: 'flex', justifyContent: 'space-between', ...mono(c, 30, light, {fontWeight: 700})}}><span>{c.C.title} 〈{c.C.cjk}〉</span><span style={{color: hot}}>LV ∞</span></div>
        <div style={{marginTop: px, height: px * 3, background: mix(night, '#000', 0.4), display: 'flex', gap: px / 2}}>
          {Array.from({length: 40}, (_, i) => <div key={i} style={{flex: 1, background: i / 40 < hp ? (i / 40 < 0.25 ? light : hot) : 'transparent'}} />)}
        </div>
      </div>
      <div style={{position: 'absolute', left: W * 0.06, bottom: H * 0.05, width: W * 0.4, padding: `${px * 2}px ${px * 3}px`, ...box, ...mono(c, 28, light)}}>
        <div style={{color: hot}}>▶ {c.C.sub}</div>
        {c.C.lines.slice(0, 2).map((l, i) => <div key={i} style={{whiteSpace: 'normal'}}>{l}</div>)}
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 7 editorial poster
const EditorialPoster: React.FC<{c: Ctx}> = ({c}) => {
  const {P, W, H, u, id} = c;
  const hot = sat(P.accent) > sat(P.primary) ? P.accent : P.primary;
  const light = mix(P.base, '#ffffff', 0.35);
  const k = enter(c, 90);
  return (
    <AbsoluteFill style={{background: hot, overflow: 'hidden'}}>
      <Defs>
        <FTone id={`${id}e`} stops={[mix(P.ink, '#000', 0.2), P.ink, mix(P.ink, hot, 0.4), mix(hot, light, 0.72), light]} gain={1.35} gamma={0.72} />
      </Defs>
      <AbsoluteFill style={{background: `radial-gradient(ellipse 60% 70% at 62% 40%, ${rgba(light, 0.28)}, transparent 70%), linear-gradient(180deg, transparent 55%, ${rgba(P.ink, 0.35)})`}} />
      <div style={{position: 'absolute', left: -W * 0.02 - k, top: H * 0.1, fontFamily: c.F.serif, fontWeight: 900, fontStyle: 'italic', fontSize: 560 * u, lineHeight: 0.8, letterSpacing: '-0.07em', color: light, whiteSpace: 'nowrap'}}>{c.C.title}</div>
      <div style={{position: 'absolute', right: W * 0.03 - k * 0.4, bottom: -H * 0.04, fontFamily: c.F.cjkSerif, fontWeight: 900, fontSize: 430 * u, lineHeight: 1, color: 'transparent', WebkitTextStroke: `${3 * u}px ${rgba(P.ink, 0.75)}`, whiteSpace: 'nowrap'}}>{c.C.cjk}</div>
      <Figure c={c} h={H * 1.62} x={W * 0.55 + k * 0.5} y={H * 0.36} filter={`${id}e`} style={{filter: `url(#${id}e) drop-shadow(${-14 * u}px ${12 * u}px 0 ${rgba(P.ink, 0.55)})`}} />
      <div style={{position: 'absolute', left: W * 0.045, bottom: H * 0.07, ...mono(c, 22, light)}}>
        <div style={{width: 90 * u, height: 6 * u, background: light, marginBottom: 14 * u}} />
        <div style={{fontWeight: 700}}>{c.C.code} — {c.C.sub}</div>
        {c.C.lines.slice(0, 2).map((l, i) => <div key={i} style={{opacity: 0.85}}>{l}</div>)}
      </div>
      <div style={{position: 'absolute', right: W * 0.04, top: H * 0.06, ...mono(c, 22, P.ink, {fontWeight: 700}), writingMode: 'vertical-rl'}}>{c.C.lines[2] ?? c.C.sub} · {c.C.code}</div>
      <AbsoluteFill style={{background: `repeating-linear-gradient(0deg, ${rgba(P.ink, 0.1)} 0 1px, transparent 1px ${3 * u}px)`, mixBlendMode: 'multiply'}} />
      <Paper id={`${id}p`} amount={0.16} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 8 prism fragment
const PrismFragment: React.FC<{c: Ctx}> = ({c}) => {
  const {P, W, H, u, id} = c;
  const hot = sat(P.accent) > sat(P.primary) ? P.accent : P.primary;
  const light = mix(P.base, '#ffffff', 0.4);
  const deep = mix(P.ink, P.primary, 0.3);
  // facets: a fan of polygons from a point beside the face
  const o: [number, number] = [0.3, 0.74];
  const face: [number, number] = [0.56, 0.38];
  const inTri = (p: [number, number], [a, b, d]: [number, number][]) => {
    const sg = (p1: [number, number], p2: [number, number], p3: [number, number]) => (p1[0] - p3[0]) * (p2[1] - p3[1]) - (p2[0] - p3[0]) * (p1[1] - p3[1]);
    const d1 = sg(p, a, b), d2 = sg(p, b, d), d3 = sg(p, d, a);
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
  };
  const ring: [number, number][] = [[0, 0], [0.3, 0], [0.62, 0], [1, 0], [1, 0.4], [1, 0.78], [0.82, 1], [0.45, 1], [0.14, 1], [0, 0.66], [0, 0.3]];
  const facets = ring.map((p, i) => [o, p, ring[(i + 1) % ring.length]] as [number, number][]);
  const k = prog(c.t, 0, 6, Ease.expoOut);
  const pt = (p: [number, number]) => `${p[0] * 100}% ${p[1] * 100}%`;
  return (
    <AbsoluteFill style={{background: `linear-gradient(135deg, ${deep}, ${mix(P.ink, '#000', 0.3)} 55%, ${mix(deep, hot, 0.35)})`, overflow: 'hidden'}}>
      <Defs>
        <FTone id={`${id}a`} stops={[mix(P.ink, '#000', 0.2), mix(P.ink, P.primary, 0.5), mix(P.primary, light, 0.45), mix(P.primary, light, 0.8), light]} gain={1.02} gamma={0.9} />
        <FTone id={`${id}b`} stops={[light, mix(light, hot, 0.55), mix(hot, P.ink, 0.35), P.ink]} gain={1.35} gamma={0.75} />
      </Defs>
      <div style={{position: 'absolute', left: W * 0.04, top: H * 0.3, fontFamily: c.F.display, fontSize: 420 * u, lineHeight: 0.85, color: rgba(light, 0.13), letterSpacing: '-0.02em', whiteSpace: 'nowrap'}}>{c.C.title}</div>
      {facets.map((f, i) => {
        const hold = inTri(face, f); // the face's own facet: positive print, no slip
        const neg = !hold && i % 4 === 2;
        const dx = hold ? 0 : (hash2(i, c.seed) - 0.5) * 90 * u * (0.4 + 0.6 * k);
        const dy = hold ? 0 : (hash2(i, c.seed + 9) - 0.5) * 60 * u * (0.4 + 0.6 * k);
        const sc = hold ? 1 : 1 + (hash2(i, c.seed + 3) - 0.3) * 0.16;
        return (
          <AbsoluteFill key={i} style={{clipPath: `polygon(${f.map(pt).join(', ')})`}}>
            {neg ? <AbsoluteFill style={{background: rgba(hot, 0.85)}} /> : i % 3 === 0 ? <AbsoluteFill style={{background: rgba(light, 0.07)}} /> : null}
            <AbsoluteFill style={{transform: `translate(${dx}px, ${dy}px) scale(${sc})`, transformOrigin: pt(o)}}>
              <Figure c={c} h={H * 1.55} x={W * 0.56} y={H * 0.38} filter={neg ? `${id}b` : `${id}a`} />
            </AbsoluteFill>
          </AbsoluteFill>
        );
      })}
      <svg width={W} height={H} style={{position: 'absolute'}}>
        {ring.map((p, i) => <line key={i} x1={o[0] * W} y1={o[1] * H} x2={p[0] * W} y2={p[1] * H} stroke={i % 4 === 2 ? hot : light} strokeWidth={(i % 3 === 0 ? 3 : 1.5) * u} opacity={0.8} />)}
        {ring.map((p, i) => <line key={`g${i}`} x1={o[0] * W} y1={o[1] * H} x2={p[0] * W} y2={p[1] * H} stroke={light} strokeWidth={10 * u} opacity={0.08} />)}
      </svg>
      <div style={{position: 'absolute', left: W * 0.045, bottom: H * 0.07, fontFamily: c.F.cjkSerif, fontWeight: 900, fontSize: 170 * u, color: light, lineHeight: 1}}>{c.C.cjk}</div>
      <div style={{position: 'absolute', left: W * 0.05, top: H * 0.07, ...mono(c, 22, light)}}><span style={{color: hot, fontWeight: 700}}>{c.C.code}</span> · {c.C.sub}</div>
      <div style={{position: 'absolute', right: W * 0.04, bottom: H * 0.07, textAlign: 'right', ...mono(c, 20, light)}}>{c.C.lines.slice(0, 3).map((l, i) => <div key={i}>{l}</div>)}</div>
      <Paper id={`${id}p`} amount={0.14} blend="overlay" />
    </AbsoluteFill>
  );
};

const MAP: Record<PosterName, React.FC<{c: Ctx}>> = {
  magazine_collage: MagazineCollage, blueprint_plate: BlueprintPlate, film_contact: FilmContact, halftone_marquee: HalftoneMarquee,
  tactical_hud_nv: TacticalHudNv, pixel_rpg_boss: PixelRpgBoss, editorial_poster: EditorialPoster, prism_fragment: PrismFragment,
};

/** One poster. `t` = frames since this cut began (drives its 5-frame entrance; nothing pulses afterwards). */
export const PosterFlash: React.FC<PosterArt & {name: PosterName; t?: number; copy?: PosterCopy; seed?: number; inks?: Partial<Palette>}> = ({name, t, copy, seed = 1, inks, ...art}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const theme = useTheme();
  const id = 'pf' + React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const C: Required<PosterCopy> = {
    title: copy?.title ?? theme.lexicon[0] ?? theme.name.toUpperCase(),
    cjk: copy?.cjk ?? theme.symbols.find((s) => /[\u3400-\u9fff]/.test(s)) ?? '',
    sub: copy?.sub ?? theme.lexicon[1] ?? '',
    code: copy?.code ?? 'N°001',
    lines: copy?.lines ?? theme.symbols.slice(0, 6),
  };
  const Comp = MAP[name];
  return <Comp c={{...art, t: t ?? frame, P: inks ? {...theme.palette, ...inks} : theme.palette, F: theme.fonts, C, W: width, H: height, u: height / 1080, id, seed}} />;
};

/**
 * The run: cut i shows `order[i]` from `cutFrames[i]` (local frames, from beats.json) to the next cut.
 * `arts` alternate per cut (two poses, a second scene), so no two neighbours show the same picture.
 */
export const PosterFlashRun: React.FC<{
  arts: PosterArt[];
  cutFrames: number[];
  order?: PosterName[];
  copy?: PosterCopy;
  /** Copy per cut (merged over `copy`): give each poster its own line of the story. */
  copies?: PosterCopy[];
  /** Inks per cut, merged over the theme's palette. Several posters flood their ground with the accent: in one run let one do it and hand the others `{accent: <a quiet ink>}`. */
  inks?: (Partial<Palette> | undefined)[];
  seed?: number;
}> = ({arts, cutFrames, order = POSTERS, copy, copies, inks, seed = 1}) => {
  const frame = useCurrentFrame();
  let idx = -1;
  for (let i = 0; i < cutFrames.length; i++) if (frame >= cutFrames[i]) idx = i;
  if (idx < 0 || !arts.length) return null;
  const art = arts[idx % arts.length];
  return <PosterFlash key={idx} {...art} name={order[idx % order.length]} t={frame - cutFrames[idx]} copy={{...copy, ...(copies?.[idx] ?? {})}} inks={inks?.[idx]} seed={seed + idx} />;
};
