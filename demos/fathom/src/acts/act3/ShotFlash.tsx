// FATHOM · 3A · the drop (bar 8): eight half-beat cuts, eight posters. The run speaks one line:
//   ECHO / 回声 / SOME- / THING / DOWN / THERE / ANS- / WERS.   -> and 3B says CONTACT.
// Neighbours never share a ground, a scale or a side:
//   01 fog  macro   the eye (clip_visor), Ben-Day        iris = the ring the vacuum left on screen, redrawn in SVG
//   02 ink  full    hero_a, negative stencil
//   03 teal medium  hero_b, blueprint with callouts
//   04 fog  tight   hero_b face as a sounding chart: strips of hatch / stencil hang to different depths
//   05 ink  medium  hero_b, 8-bit; the word walks down a seabed profile
//   06 teal tiny    hero_a on a lead line, the painting itself
//   07 ink  bust    hero_a in ASCII, the word in front
//   08 fog  large   hero_b, silhouette; only the lamp has colour
// The line has to read at two words a second: whatever crosses a word, every letter keeps all its strokes.
import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Ease, GroundPlate, hash2, img, lerp, mix, ShaderLayer, Shake, clamp01, rgba, speedRamp, useTheme} from '@arsenal';
import type {Palette} from '@arsenal';
import {aim, Big, Callout, dotPath, EYES, HA, HB, H, land, Mono, rays, Scale, SheetEdge, Svg, Ticks, W, widthAt} from './kit';
import {ClipFx} from './fx';
import {RING} from './ShotVacuum';

const HERO_A = img('hero_a.png');
const HERO_B = img('hero_b.png');
const N = 8;

/** k: 1 on the cut, settles in ~4 frames. t: frames since the cut. e: slam-and-creep 0..1 over the cut. */
type P = {k: number; t: number; e: number; C: Palette};

// 01 ------------------------------------------------------------------------------------------
/**
 * The iris is drawn, not printed: the clip's own reflections (two dots over an arc) turn into a smiley inside the ring.
 * Radial fibres, a pupil that constricts in the frames after the echo lands, the lid across the top, and one highlight:
 * her lantern. Units are px around the centre at RING.r1.
 */
const LID = 'M-262 -126C-190 -178 -120 -200 -40 -211S90 -219 150 -216S230 -206 262 -194';
const Iris: React.FC<{s: number; k: number; t: number; C: Palette}> = ({s, k, t, C}) => {
  const r = RING.r1 + 6;
  const pupil = 84 + 54 * Math.exp(-0.5 * t);
  const spokes = (n: number, seed: number, from: (i: number) => number, to: (i: number) => number, w: [number, number]) => {
    let d = '';
    for (let i = 0; i < n; i++) {
      const a = ((i + hash2(i, seed) * 0.8) / n) * Math.PI * 2;
      const hw = (w[0] + hash2(i, seed + 1) * (w[1] - w[0])) / 2;
      const [c, q] = [Math.cos(a), Math.sin(a)];
      const [r0, r1] = [from(i), to(i)];
      d += `M${(c * r0 - q * hw).toFixed(1)} ${(q * r0 + c * hw).toFixed(1)}L${(c * r1).toFixed(1)} ${(q * r1).toFixed(1)}L${(c * r0 + q * hw).toFixed(1)} ${(q * r0 - c * hw).toFixed(1)}Z`;
    }
    return d;
  };
  return (
    <g transform={`translate(${W / 2} ${H / 2}) scale(${s})`}>
      <defs>
        <clipPath id="a3-iris">
          <circle r={r} />
        </clipPath>
        <clipPath id="a3-lid">
          <path d={`${LID}V320H-262Z`} />
        </clipPath>
      </defs>
      <g clipPath="url(#a3-lid)">
        <g clipPath="url(#a3-iris)">
          <circle r={r} fill={C.primary} />
          <path d={spokes(74, 11, () => pupil + 6, (i) => 150 + 46 * hash2(i, 41), [7, 13])} fill={mix(C.primary, C.base, 0.62)} />
          <path d={spokes(96, 23, () => r, (i) => 116 + 66 * hash2(i, 47), [5, 12])} fill={C.ink} />
          <path d={spokes(58, 31, () => pupil - 4, (i) => pupil + 16 + 40 * hash2(i, 53), [9, 17])} fill={C.ink} />
          <circle r={r - 9} fill="none" stroke={C.ink} strokeWidth={20} />
          <circle r={pupil} fill={C.ink} />
          <path d={dotPath({box: [-r, -r, 2 * r, 190], cell: 13, ang: 0.5236, tone: (_x, y) => clamp01((-96 - y) / 120) * 0.95})} fill={C.ink} />
          <g transform={`translate(${-74 - 5 * k} -66) rotate(-9) scale(1.52)`}>
            <path d="M-15 -37A17 21 0 0 1 15 -37" fill="none" stroke={C.base} strokeWidth={5} />
            <rect x={-20} y={-37} width={40} height={10} rx={2} fill={C.base} />
            <rect x={-16} y={-24} width={32} height={42} rx={5} fill={C.accent} />
            <path d="M-5.5 -24V18M5.5 -24V18" stroke={C.ink} strokeWidth={3.4} />
            <rect x={-20} y={21} width={40} height={11} rx={2} fill={C.base} />
          </g>
        </g>
      </g>
      <path d={LID} fill="none" stroke={C.ink} strokeWidth={15} clipPath="url(#a3-iris)" />
    </g>
  );
};
const Eye: React.FC<P> = ({k, t, C}) => {
  const theme = useTheme();
  const band = 800;
  const zoom = (RING.r1 / (EYES.iris * H)) * (1 + 0.05 * k + 0.004 * t);
  const R = RING.r1 * (1 + 0.05 * k + 0.004 * t);
  const h = 232;
  const ww = widthAt('ECHO', h, theme.fonts.display);
  const gap = (W - 108 - ww * 3) / 2;
  return (
    <AbsoluteFill style={{background: C.base}}>
      <AbsoluteFill style={{clipPath: `inset(0 0 ${H - band}px 0)`}}>
        <ClipFx clip="clip_visor.mp4" at={EYES.frame} mode="benday" cell={13} gain={2.5} gamma={0.82} view={aim({src: EYES.right, at: [0.5, 0.5], zoom, ta: EYES.ta, cover: true})} />
      </AbsoluteFill>
      <Svg>
        <line x1={0} x2={W / 2 - R} y1={H / 2} y2={H / 2} stroke={C.ink} strokeWidth={2} />
        <line x1={W / 2 + R} x2={W} y1={H / 2} y2={H / 2} stroke={C.ink} strokeWidth={2} />
        <Iris s={R / RING.r1} k={k} t={t} C={C} />
        <circle cx={W / 2} cy={H / 2} r={R + 15} fill="none" stroke={C.ink} strokeWidth={22} />
        <circle cx={W / 2} cy={H / 2} r={R + 15} fill="none" stroke={C.accent} strokeWidth={9} />
        <rect x={0} y={band} width={W} height={H - band} fill={C.base} />
        <line x1={0} x2={W} y1={band} y2={band} stroke={C.ink} strokeWidth={5} />
        <Ticks x={0} y={band} len={W} step={24} color={C.ink} size={[10, 20]} shift={k * 90} />
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(${k * 260 * (i + 1)} 0)`}>
            <Big text="ECHO" box={[54 + i * (ww + gap), 838, null, h]} fill={i === 0 ? C.ink : i === 1 ? C.primary : 'none'} stroke={i === 2 ? C.ink : undefined} sw={3.5} />
          </g>
        ))}
        {/* the reading that the vacuum was waiting for */}
        <g transform={`translate(${W - 54 - 392 + 120 * k} 560)`}>
          <rect width={392} height={118} fill={C.ink} />
          <Big text="14.6 s" box={[18, 18, null, 82]} fill={C.base} />
        </g>
      </Svg>
      <Mono at={[W - 54 - 136, 574]} size={12} color={C.base} track={0.1} lh={1.55} style={{transform: `translateX(${120 * k}px)`}}>
        {'Δt = 2d / c\nd = 10 994\nc = 1 506'}
      </Mono>
    </AbsoluteFill>
  );
};

// 02 ------------------------------------------------------------------------------------------
const Huisheng: React.FC<P> = ({k, t, e, C}) => {
  const theme = useTheme();
  const v = aim({src: HA.helmet, at: [0.262 - 0.012 * k, 0.318], zoom: 1.03 * (1 + 0.16 * k), rot: -0.12 - 0.05 * k, ta: HA.ta});
  const [hx, hy] = land(v, HA.helmet, HA.ta);
  return (
    <AbsoluteFill style={{background: C.ink}}>
      <GroundPlate color={C.ink} ink={C.base} mode="grid" cell={60} vignette={0} shift={[k * 30, 0]} />
      <Svg>
        {Array.from({length: 15}).map((_, i) => (
          <circle key={i} cx={hx} cy={hy} r={96 + i * (84 + 10 * e) + k * 60} fill="none" stroke={C.primary} strokeWidth={i % 3 === 0 ? 4 : 1.6} strokeOpacity={1 - i * 0.05} strokeDasharray={i % 3 === 2 ? '3 10' : undefined} />
        ))}
        <g transform={`translate(${70 * k} 0)`}>
          <Big text="回" box={[566, 196, 640, 722]} font={theme.fonts.cjkSerif} weight={900} fill={C.primary} />
        </g>
        <g transform={`translate(${190 * k} 0)`}>
          <Big text="声" box={[1204, 148, 688, 778]} font={theme.fonts.cjkSerif} weight={900} fill={C.primary} />
        </g>
      </Svg>
      <ShaderLayer source={HERO_A} style="stencil" fit="contain" view={v} palette={{ink: C.base, base: C.ink}} />
      <Svg>
        <line x1={1306} x2={1866} y1={978} y2={978} stroke={C.base} strokeWidth={2} />
        <text x={1306} y={1016} fontFamily={theme.fonts.serif} fontStyle="italic" fontWeight={600} fontSize={30} fill={C.base}>
          huíshēng, <tspan fontStyle="normal" fontWeight={400}>n. a sound that comes back</tspan>
        </text>
      </Svg>
      <Mono at={[54, 978]} size={13} color={C.base}>{'RANGE 10 994 m\nTL = 20 log r'}</Mono>
    </AbsoluteFill>
  );
};

// 03 ------------------------------------------------------------------------------------------
const Some: React.FC<P> = ({k, t, e, C}) => {
  const theme = useTheme();
  const v = aim({src: HB.helmet, at: [0.771 + 0.01 * k, 0.322], zoom: 1.6 * (1 + 0.14 * k), rot: 0.03 * k, ta: HB.ta});
  const L = land(v, HB.lamp, HB.ta);
  const M = land(v, HB.helmet, HB.ta);
  const S = land(v, [0.705, 0.395], HB.ta);
  const r = 131;
  // the word stands clear of the lantern and the body; its hyphen is drawn as a beam that runs behind her and off the sheet
  const h = 388;
  const y = 1018 - h;
  const end = 54 + widthAt('SOME', h, theme.fonts.display);
  const beam = lerp(end + 150, W + 60, Ease.expoOut(clamp01((t + 0.6) / 6)));
  return (
    <AbsoluteFill style={{background: C.primary}}>
      <GroundPlate color={C.primary} ink={C.base} mode="grid" cell={44} vignette={0} shift={[-k * 40, 0]} />
      <Svg>
        <path d={dotPath({box: [0, 560, W, 520], cell: 15, tone: (x, py) => clamp01((py - 600) / 620) * 0.5 * (x > 1500 ? 1 : 0.55)})} fill={C.ink} fillOpacity={0.5} />
        <g transform={`translate(${-150 * k} 0)`}>
          <Big text="SOME" box={[54, y, null, h]} fill={C.ink} />
          <rect x={end + 26} y={y + h * 0.555} width={beam - end - 26} height={h * 0.15} fill={C.ink} />
          {/* the word is a part like any other: it carries its own dimension */}
          <g stroke={C.base} strokeWidth={1.6}>
            <path d={`M54 ${y - 46}V${y - 16}M${end} ${y - 46}V${y - 16}M54 ${y - 31}H${(54 + end) / 2 - 72}M${(54 + end) / 2 + 72} ${y - 31}H${end}`} fill="none" />
          </g>
        </g>
        <circle cx={M[0]} cy={M[1]} r={183} fill="none" stroke={C.base} strokeWidth={1.4} strokeDasharray="14 8" />
        <line x1={M[0] - 216} x2={M[0] + 216} y1={M[1]} y2={M[1]} stroke={C.base} strokeWidth={1} strokeDasharray="22 6 4 6" />
        <line y1={M[1] - 216} y2={M[1] + 216} x1={M[0]} x2={M[0]} stroke={C.base} strokeWidth={1} strokeDasharray="22 6 4 6" />
      </Svg>
      <Mono at={[(54 + end) / 2 - 150 * k, y - 42]} size={14} color={C.base} style={{transform: 'translateX(-50%)'}}>2 140 mm</Mono>
      {/* x-ray: `lighten` keeps the drawing, so the beam reads straight through the body */}
      <AbsoluteFill style={{mixBlendMode: 'lighten'}}>
        <ShaderLayer source={HERO_B} style="blueprint" fit="contain" view={v} scale={8} palette={{primary: mix(C.primary, C.ink, 0.55)}} />
      </AbsoluteFill>
      <ShaderLayer source={HERO_B} style="none" fit="contain" view={v} outside={false} lens={{shape: 'ellipse', cx: L[0] / W, cy: L[1] / H, rx: r / W, ry: r / H, ring: 5}} />
      <Svg>
        <Scale cx={L[0]} cy={L[1]} r={r + 27} color={C.base} turn={e * 40} n={90} />
        <Callout from={[L[0] - r * 0.72, L[1] - r * 0.72]} to={[600, 236]} end={-546} color={C.base} title="LAMP 05" sub="BEACON −··· · ·− −·−· −−− −·" size={17} />
        <Callout from={[M[0] + 97, M[1] - 97]} to={[1690, 172]} end={176} color={C.base} plate={C.primary} title="VISOR ⌀ 420" sub="1 086 bar" size={17} />
        <Callout from={S} to={[1716, 548]} end={150} color={C.base} plate={C.primary} title="FIN JOINT" sub="2 × 180°" size={17} />
      </Svg>
    </AbsoluteFill>
  );
};

// 04 ------------------------------------------------------------------------------------------
// x from / to, how deep the strip hangs, which print it carries
const STRIPS: [number, number, number, 0 | 1][] = [
  [246, 420, 468, 1],
  [420, 594, 372, 0],
  [594, 768, 520, 1],
  [768, 942, 446, 0],
  [942, 1116, 548, 1],
  [1116, 1290, 900, 0],
  [1290, 1464, 1000, 1],
  [1464, 1638, 852, 0],
  [1638, 1812, 706, 1],
  [1812, 1920, 420, 0],
];
const Thing: React.FC<P> = ({k, e, C}) => {
  const view = (dy: number) => aim({src: [0.578, 0.318], at: [0.672, 0.43 + dy], zoom: 4.15 * (1 + 0.08 * k), ta: HB.ta});
  const drop = (i: number) => STRIPS[i][2] + (i % 2 ? 26 : -18) * e - k * (90 + 46 * ((i * 5) % 7));
  const clip = (w: 0 | 1) => `path('${STRIPS.map((st, i) => (st[3] === w ? `M${st[0]} -20H${st[1]}V${drop(i)}H${st[0]}Z` : '')).join('')}')`;
  return (
    <AbsoluteFill style={{background: C.base}}>
      <GroundPlate color={C.base} ink={C.ink} mode="lines" cell={30} vignette={0} />
      <AbsoluteFill style={{clipPath: clip(0)}}>
        <AbsoluteFill style={{background: C.base}} />
        <ShaderLayer source={HERO_B} style="hatch" fit="contain" view={view(-0.018 - 0.01 * e)} scale={9} />
      </AbsoluteFill>
      <AbsoluteFill style={{clipPath: clip(1)}}>
        <AbsoluteFill style={{background: C.primary}} />
        <ShaderLayer source={HERO_B} style="stencil" fit="contain" view={view(0.018 + 0.01 * e)} palette={{primary: mix(C.primary, C.ink, 0.45)}} />
      </AbsoluteFill>
      <Svg>
        {STRIPS.map((st, i) => (
          <g key={i}>
            <line x1={st[0]} x2={st[0]} y1={0} y2={drop(i)} stroke={C.ink} strokeWidth={1.4} />
            <line x1={st[1]} x2={st[1]} y1={0} y2={drop(i)} stroke={C.ink} strokeWidth={1.4} />
            <rect x={st[0]} y={drop(i) - 6} width={st[1] - st[0]} height={12} fill={C.ink} />
          </g>
        ))}
        <g transform={`translate(${-130 * k - 6 * e} 0)`}>
          <Big text="THING" box={[70, 600, null, 432]} fill={C.ink} />
        </g>
      </Svg>
      {STRIPS.map((st, i) =>
        i < 5 || st[1] > W - 20 ? null : (
          <Mono key={i} at={[st[0] + 8, drop(i) + 12]} size={15} weight={600} color={C.ink} track={0.06}>{`−${[7240, 9310, 6870, 4120][i - 5]}`}</Mono>
        ),
      )}
      <Mono at={[W - 54, 964]} right size={13} color={C.ink}>{'10 SOUNDINGS\nONE FACE'}</Mono>
    </AbsoluteFill>
  );
};

// 05 ------------------------------------------------------------------------------------------
const Down: React.FC<P> = ({k, t, C}) => {
  const v = aim({src: HB.lamp, at: [0.152 - 0.01 * k, 0.56], zoom: 1.84 * (1 + 0.16 * k), ta: HB.ta});
  const L = land(v, HB.lamp, HB.ta);
  const hh = 424;
  const X = [900, 1126, 1350, 1650, 1866];
  const Y = [60, 230, 400, 570];
  const D = ['− 2 700', '− 5 500', '− 8 200', '−10 994'];
  const bed = X.slice(0, 4).map((x, i) => `${i ? 'H' : 'M'}${x - 12}${i ? 'V' : ' '}${Y[i] + hh}`).join('') + `H${W}`;
  const floor = (x: number) => (x < X[1] - 12 ? Y[0] : x < X[2] - 12 ? Y[1] : x < X[3] - 12 ? Y[2] : Y[3]) + hh;
  return (
    <AbsoluteFill style={{background: C.ink}}>
      <GroundPlate color={C.ink} ink={C.base} mode="dots" cell={42} vignette={0} shift={[0, -k * 30]} />
      <Svg>
        <path d={dotPath({box: [0, 820, W, 270], cell: 17, ang: 0, tone: (_x, y) => clamp01((y - 860) / 260) * 0.8})} fill={mix(C.primary, C.ink, 0.45)} />
      </Svg>
      <ShaderLayer source={HERO_B} style="pixel" fit="contain" view={v} scale={12} palette={{accent: mix(C.primary, C.base, 0.55)}} />
      <ShaderLayer source={HERO_B} style="pixel" fit="contain" view={v} scale={12} outside={false} palette={{accent: C.accent, base: C.accent, primary: mix(C.primary, C.accent, 0.4)}} lens={{shape: 'rect', cx: L[0] / W, cy: L[1] / H, rx: 118 / W, ry: 104 / H}} />
      <Svg>
        {/* the seabed, cut out of the picture so nothing runs behind the steps */}
        <defs>
          <clipPath id="a3-bed">
            <path d={`${bed}V${H}H${X[0] - 12}Z`} />
          </clipPath>
        </defs>
        <path d={`${bed}V${H}H${X[0] - 12}Z`} fill={C.ink} />
        <path clipPath="url(#a3-bed)" d={dotPath({box: [X[0] - 12, Y[0] + hh, W - X[0] + 12, H - Y[0] - hh], cell: 17, tone: (x, y) => (y > floor(x) - 9 ? clamp01(1 - (y - floor(x)) / 470) * 0.94 : 0)})} fill={C.primary} />
        <path d={bed} fill="none" stroke={C.base} strokeWidth={4} />
        <line x1={X[0] - 12} x2={X[0] - 12} y1={Y[0] + hh} y2={H} stroke={C.base} strokeWidth={4} />
        {['D', 'O', 'W', 'N'].map((ch, i) => {
          const p = Ease.backOut(clamp01((t + 2.4 - i * 1.1) / 3));
          const y = Y[i] - (1 - p) * 330;
          return <Big key={i} text={ch} box={[X[i], y, X[i + 1] - X[i] - 24, hh - 14]} fill={i === 3 ? C.base : C.ink} stroke={i === 3 ? undefined : C.base} sw={6} />;
        })}
      </Svg>
      {D.map((d, i) => (
        <div key={i} style={{position: 'absolute', left: X[i], top: Y[i] + hh + 14, background: C.ink, padding: '1px 9px 2px', opacity: i === 3 && t < 2 ? 0 : 1}}>
          <Mono size={16} weight={600} color={C.base} track={0.06} style={{position: 'static'}}>{`${d} m`}</Mono>
        </div>
      ))}
    </AbsoluteFill>
  );
};

// 06 ------------------------------------------------------------------------------------------
const There: React.FC<P> = ({k, t, e, C}) => {
  const theme = useTheme();
  const x = 1486;
  const v = aim({src: [0.348, 0.028], at: [x / W, 0.47 - 0.3 * k], zoom: 0.47, rot: 0.06 - 0.16 * k, ta: HA.ta});
  const L = land(v, HA.lamp, HA.ta);
  const top = land(v, [0.348, 0.028], HA.ta);
  const sink = [0, 26, 66, 124, 200];
  return (
    <AbsoluteFill style={{background: C.primary}}>
      <GroundPlate color={C.primary} ink={C.ink} mode="grid" cell={54} vignette={0} shift={[0, -k * 50]} />
      <Svg>
        <path d={dotPath({box: [0, 0, W, 520], cell: 16, tone: (_x, y) => clamp01(1 - y / 430) * 0.62})} fill={C.ink} fillOpacity={0.9} />
        <Big text="THERE" box={[54, 92, W - 108, 742]} fill={C.base} char={(i) => ({y: sink[i] * (1 + 0.04 * e) - k * (70 + i * 60)})} />
        {Array.from({length: 7}).map((_, i) => {
          const r = 46 + i * 58 + e * 16;
          return <path key={i} d={`M${L[0] - r * 0.9} ${L[1] + r * 0.43}A${r} ${r} 0 0 0 ${L[0] + r * 0.9} ${L[1] + r * 0.43}`} fill="none" stroke={C.ink} strokeWidth={5 - i * 0.55} strokeOpacity={1 - i * 0.11} />;
        })}
        {/* the lead line: a fathom mark every two */}
        <line x1={x} x2={top[0]} y1={-10} y2={top[1]} stroke={C.ink} strokeWidth={4} />
        {Array.from({length: 12}).map((_, i) => {
          const y = 44 + i * 44;
          return y < top[1] - 10 ? <rect key={i} x={x - (i % 3 === 0 ? 15 : 8)} y={y} width={i % 3 === 0 ? 30 : 16} height={i % 3 === 0 ? 7 : 4} fill={C.ink} /> : null;
        })}
      </Svg>
      {/* half a hand high: any screen would break her into specks, so this one is the painting itself */}
      <ShaderLayer source={HERO_A} style="none" fit="contain" view={v} />
      <Svg>
        <circle cx={L[0]} cy={L[1]} r={13} fill={C.accent} />
        <circle cx={L[0]} cy={L[1]} r={22 + 10 * k} fill="none" stroke={C.accent} strokeWidth={3} />
        <text x={54} y={1012} fontFamily={theme.fonts.serif} fontStyle="italic" fontWeight={600} fontSize={40} fill={C.ink}>
          by the deep, six thousand
        </text>
      </Svg>
      <Mono at={[54, 900]} size={14} color={C.ink}>{'LEAD LINE 6 012 fm\nMARK 5 / 7 / 10 / 13'}</Mono>
    </AbsoluteFill>
  );
};

// 07 ------------------------------------------------------------------------------------------
const Ans: React.FC<P> = ({k, e, C}) => {
  const v = aim({src: HA.helmet, at: [0.81 + 0.012 * k, 0.4], zoom: 3.3 * (1 + 0.12 * k), ta: HA.ta});
  const M = land(v, HA.helmet, HA.ta);
  const box: [number, number, number | null, number] = [54, 284, null, 596];
  return (
    <AbsoluteFill style={{background: C.ink}}>
      <GroundPlate color={C.ink} ink={C.base} mode="lines" cell={30} vignette={0} shift={[k * 30, 0]} />
      <ClipFx image="hero_a.png" mode="ascii" view={v} cell={8} gain={1.35} gamma={0.9} local={1.2} />
      <Svg>
        <circle cx={M[0]} cy={M[1]} r={248 + 40 * k} fill="none" stroke={C.accent} strokeWidth={3} />
        <Scale cx={M[0]} cy={M[1]} r={300 + 40 * k} color={C.base} turn={-e * 30} n={120} />
        {/* in front this time: her ribbons pass behind the letters, an ink keyline keeps the two apart */}
        <g transform={`translate(${-170 * k - 8 * e} 0)`}>
          <Big text="ANS-" box={box} fill={C.ink} stroke={C.ink} sw={30} />
          <Big text="ANS-" box={box} fill={C.primary} />
        </g>
      </Svg>
      <Mono at={[54, 972]} size={13} color={C.base}>{'f = 12 kHz   λ = c / f\n−··· · ·− −·−· −−− −·'}</Mono>
    </AbsoluteFill>
  );
};

// 08 ------------------------------------------------------------------------------------------
const Wers: React.FC<P> = ({k, e, C}) => {
  const v = aim({src: HB.helmet, at: [0.272 - 0.01 * k, 0.34], zoom: 1.5 * (1 + 0.14 * k), rot: -0.05, ta: HB.ta});
  const L = land(v, HB.lamp, HB.ta);
  const box: [number, number, number | null, number] = [W - 74, 654, null, 374];
  return (
    <AbsoluteFill style={{background: C.base}}>
      <GroundPlate color={C.base} ink={C.ink} mode="dots" cell={36} vignette={0} shift={[k * 30, 0]} />
      <Svg>
        <path d={rays(L[0], L[1], 190 + 120 * k, 2300, 46, 5, [1.4, 4.6])} fill={C.primary} />
        <circle cx={L[0]} cy={L[1]} r={186 + 120 * k} fill={C.base} />
        <circle cx={L[0]} cy={L[1]} r={186 + 120 * k} fill="none" stroke={C.ink} strokeWidth={4} />
        <Scale cx={L[0]} cy={L[1]} r={166 + 110 * k} color={C.ink} turn={e * 30} n={90} />
      </Svg>
      <ShaderLayer source={HERO_B} style="silhouette" fit="contain" view={v} palette={{primary: C.ink}} />
      <ShaderLayer source={HERO_B} style="none" fit="contain" view={v} outside={false} lens={{shape: 'rect', cx: L[0] / W, cy: L[1] / H, rx: 92 / W, ry: 80 / H, angle: -0.05}} />
      {/* ink on ink: the word stands in front of her hand and a fog keyline keeps the W whole */}
      <Svg>
        <g transform={`translate(${200 * k + 8 * e} 0)`}>
          <Big text="WERS." box={box} align="r" fill={C.base} stroke={C.base} sw={34} />
          <Big text="WERS." box={box} align="r" fill={C.ink} />
        </g>
      </Svg>
    </AbsoluteFill>
  );
};

const CUTS: {C: React.FC<P>; edge: (c: Palette) => string; mark: (c: Palette) => string; plate: (c: Palette) => string; label: string; right: string}[] = [
  {C: Eye, edge: (c) => c.ink, mark: (c) => c.ink, plate: (c) => c.base, label: 'BEN-DAY / VISOR', right: 'PING 05  RETURNED'},
  {C: Huisheng, edge: (c) => c.base, mark: (c) => c.primary, plate: (c) => c.ink, label: 'STENCIL / NEGATIVE', right: 'φ 11°21′N  λ 142°12′E'},
  {C: Some, edge: (c) => c.base, mark: (c) => c.base, plate: (c) => c.primary, label: 'BLUEPRINT / ADS-07', right: 'P = ρgh'},
  {C: Thing, edge: (c) => c.ink, mark: (c) => c.ink, plate: (c) => c.base, label: 'HATCH × STENCIL', right: 'Re ≫ 1'},
  {C: Down, edge: (c) => c.base, mark: (c) => c.primary, plate: (c) => c.ink, label: '8-BIT / 4 TONES', right: 'TIDE LW 0434'},
  {C: There, edge: (c) => c.base, mark: (c) => c.base, plate: (c) => c.ink, label: 'TRUE COLOUR / 1 : 200', right: 'DRIFT 0.3 kn / 214°'},
  {C: Ans, edge: (c) => c.base, mark: (c) => c.primary, plate: (c) => c.ink, label: 'ASCII / 12 kHz', right: 'SONAR  ECHO  BEACON'},
  {C: Wers, edge: (c) => c.ink, mark: (c) => c.ink, plate: (c) => c.base, label: 'SILHOUETTE / LAMP', right: '∇·u = 0'},
];

export const ShotFlash: React.FC<{cuts: number[]; end: number}> = ({cuts, end}) => {
  const f = useCurrentFrame();
  const C = useTheme().palette;
  let i = 0;
  for (let n = 0; n < cuts.length; n++) if (f >= cuts[n]) i = n;
  const t = f - cuts[i];
  const len = (cuts[i + 1] ?? end) - cuts[i];
  const p: P = {k: Math.exp(-0.62 * t), t, e: speedRamp((t + 1) / len, {hit: 0.4, drift: 0.35}), C};
  const cut = CUTS[i % N];
  const Cut = cut.C;
  // f480: the ring from the vacuum on a blank sheet, lines bursting out of it. One frame.
  if (f === cuts[0])
    return (
      <AbsoluteFill style={{background: C.base}}>
        <Svg>
          <path d={rays(W / 2, H / 2, RING.r1 * 1.25, 1400, 120, 3, [0.3, 1.5])} fill={C.ink} />
          <circle cx={W / 2} cy={H / 2} r={RING.r1 + 15} fill="none" stroke={C.ink} strokeWidth={26} />
          <circle cx={W / 2} cy={H / 2} r={RING.r1 * 0.46} fill={C.ink} />
        </Svg>
      </AbsoluteFill>
    );
  return (
    <AbsoluteFill style={{background: C.ink, overflow: 'hidden'}}>
      <Shake hits={cuts} amp={11} seed={31} overscan={1.012}>
        <Cut {...p} />
      </Shake>
      <SheetEdge color={cut.edge(C)} mark={cut.mark(C)} plate={cut.plate(C)} n={i} total={N} label={cut.label} right={cut.right} k={p.k} />
      {/* the second frame of the drop is its own negative */}
      {f === cuts[0] + 1 ? <AbsoluteFill style={{backdropFilter: 'invert(1) grayscale(1) contrast(1.25)', WebkitBackdropFilter: 'invert(1) grayscale(1) contrast(1.25)', background: rgba(C.primary, 0.14)}} /> : null}
    </AbsoluteFill>
  );
};
