// FATHOM · 3E · four slanted panels on fog paper (bar 14.5 to the end of the act). They follow the slices of 3D into the
// frame like a reel (see slant.ts). Every beat the widths are re-cut, one panel takes the sheet, the hero panels change
// print, and the big word leads to the card:
//   cut   01 / 02 / 03 / 04 land                             beat 2  LIGHT  (clip_bloom, the nearest bell)
//   beat 1  DIVER  (clip_descent, source frames 0-48)        beat 3  NAME?  (hero_b)  -> ACT 4 answers
// The gutters open into the white-out that the dossier lands on.
import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {clamp01, Ease, img, ImpactFrames, lerp, mix, rgba, ShaderLayer, Shake, speedRamp, useTheme} from '@arsenal';
import type {Palette, StyleName} from '@arsenal';
import {ClipFx} from './fx';
import {aim, Big, dotPath, env, H, HA, HB, InkBar, land, Mono, rays, Reg, Svg, Ticks, W, widthAt} from './kit';
import type {Pt} from './kit';
import {edgesAt, FIRST_CUT, reel, REEL_DIR, REEL_TURN, SLANT, slice} from './slant';

const RA = W / H;
// share of the sheet per panel, one row per beat
const CUTS = [FIRST_CUT, [0.5, 0.15, 0.19, 0.16], [0.16, 0.15, 0.52, 0.17], [0.14, 0.17, 0.15, 0.54]];
const BIG = [-1, 0, 2, 3]; // the panel that owns the beat
const SKEW = (-Math.atan(SLANT) * 180) / Math.PI;
const TRACK = 0.014; // em: keeps the hook of the question mark off the E

type Look = {style: StyleName | 'print'; ground: keyof Palette; scale?: number; palette?: (c: Palette) => Partial<Palette>};
const LOOK_A: Look[] = [
  {style: 'blueprint', ground: 'primary', scale: 8, palette: (c) => ({primary: mix(c.primary, c.ink, 0.5)})},
  {style: 'stencil', ground: 'ink', palette: (c) => ({ink: c.base, base: c.ink})},
  {style: 'lineart', ground: 'base'},
  {style: 'stencil', ground: 'primary', palette: (c) => ({primary: mix(c.primary, c.ink, 0.5)})},
];
const LOOK_B: Look[] = [
  {style: 'print', ground: 'primary'},
  {style: 'stencil', ground: 'base'},
  {style: 'hatch', ground: 'base', scale: 9},
  {style: 'silhouette', ground: 'base', palette: (c) => ({primary: c.ink})},
];

/** `lead`: frames the shot is mounted before its cut, while its panels already follow 3D's slices. */
export const ShotPanels: React.FC<{len: number; beats: number[]; lead: number; crack: number}> = ({len, beats, lead, crack}) => {
  const f = useCurrentFrame() - lead;
  const theme = useTheme();
  const C = theme.palette;
  let n = 0;
  for (let i = 0; i < beats.length; i++) if (f >= beats[i]) n = i;
  const t = Math.max(0, f - beats[n]);
  const blen = (beats[n + 1] ?? len) - beats[n];
  const q = clamp01(t / blen);
  // widths: the re-cut happens on the beat, then creeps
  const s = speedRamp(clamp01((t + 1.5) / blen), {hit: 0.34, drift: 0.12});
  const from = edgesAt(CUTS[Math.max(0, n - 1)]);
  const to = edgesAt(CUTS[n]);
  const ed = to.map((x, i) => lerp(n ? from[i] : x, x, s));
  const out = Ease.expoIn(clamp01((f - (len - 13)) / 12)); // white-out
  const gap = 13;
  const surge = (a: number, b: number) => {
    const per = (b - a) / beats.length;
    return a + per * (n + 0.62 * Ease.quartOut(q) + 0.38 * q);
  };

  const panels = [0, 1, 2, 3].map((i) => {
    const shrink = ((ed[i + 1] - ed[i]) / 2) * out;
    const a = ed[i] + gap / 2 + shrink;
    const b = ed[i + 1] - gap / 2 - shrink;
    return {a, b, dy: REEL_DIR[i] * (reel(f, crack, i) - REEL_TURN)};
  });
  /** what can be seen of panel i at height y (px): [left, right], clear of its contour and of the frame edge */
  const span = (i: number, y: number, m = 34): Pt => {
    const k = SLANT * (H / 2 - y);
    return [Math.max(m, ed[i] + k + m), Math.min(W - m, ed[i + 1] + k - m)];
  };
  const mid = (i: number, y: number) => {
    const [a, b] = span(i, y);
    return (a + b) / 2;
  };
  const creep = 0.05 * q + 0.09 * env(f, beats, 0.45);
  /** source point `src` of a clip on the visible axis of panel i at height y (fraction) */
  const clipView = (i: number, src: Pt, y: number, zoom: number) => aim({src, at: [mid(i, y * H) / W, y], zoom: zoom * (1 + creep), ta: RA, cover: true});

  // the beats at n = 1 and 3 open on a one-frame duotone impact, which would burn a stencilled face away: line art there
  const la = LOOK_A[t === 0 && (n === 1 || n === 3) ? 2 : n];
  const lb = LOOK_B[n];
  const va = aim({src: HA.helmet, at: [mid(1, 0.36 * H) / W, 0.36], zoom: (n === 3 ? 3.0 : 2.6) * (1 + creep), rot: -0.05 + 0.03 * n, ta: HA.ta});
  const big = n === 3;
  const vb = aim({src: big ? [0.43, 0.335] : HB.helmet, at: [mid(3, 0.36 * H) / W, big ? 0.345 : 0.37], zoom: (big ? 1.62 : 2.3) * (1 + creep), rot: big ? -0.03 : 0.02, ta: HB.ta});
  const LB = land(vb, HB.lamp, HB.ta);

  // the descent: she sinks through the source frame, the crop follows her helmet
  const dive = surge(2, 34); // her own face is in the helmet up to source frame 37
  const helmet: Pt = [0.538 + 0.014 * clamp01(dive / 40), 0.575 + 0.19 * clamp01(dive / 40)];

  const word = (i: number, text: string, y: number, max: number) => {
    // set on the slant, fitted to what is visible of the panel
    const [a, b] = span(i, y, 46);
    const h = Math.min(max, (b - a) / (widthAt(text, 1, theme.fonts.display, 400, TRACK) + SLANT));
    const k = 1 - Ease.expoOut(clamp01((t + 1.6) / 6));
    return (
      <g transform={`translate(${(a + b) / 2} ${y}) skewX(${SKEW})`}>
        <Big text={text} box={[0, -h / 2, null, h]} align="c" track={TRACK} fill={C.base} char={(j) => ({y: (j % 2 ? 1 : -1) * 300 * k})} />
      </g>
    );
  };
  const floor = (id: string, top: number, solid: number) => (
    <g key={id}>
      <path d={dotPath({box: [0, top, W, solid - top + 20], cell: 13, ang: 0.5236, tone: (_x, y) => clamp01((y - top) / (solid - top)) * 1.05})} fill={C.ink} />
      <rect x={-200} y={solid} width={W + 400} height={H - solid + 60} fill={C.ink} />
    </g>
  );

  const body = [
    // 01 the descent
    <AbsoluteFill key="0" style={{background: C.ink}}>
      <ClipFx clip="clip_descent.mp4" at={dive} mode="grade" view={clipView(0, helmet, n === 1 ? 0.315 : 0.4, n === 1 ? 1.95 : 2.1)} gain={1.16} gamma={0.9} limeT={0.13} />
      {BIG[n] === 0 ? (
        <Svg>
          {floor('d', 620, 780)}
          {word(0, 'DIVER', 866, 300)}
        </Svg>
      ) : null}
    </AbsoluteFill>,
    // 02 hero_a, a new print every beat
    <AbsoluteFill key="1" style={{background: C[la.ground]}}>
      <Svg>
        <path d={rays(mid(1, 0.36 * H), 0.36 * H, 120, 1500, 30, 13 + n, [1.6, 4.2])} fill={la.ground === 'base' ? C.primary : mix(C.primary, C.ink, 0.35)} />
      </Svg>
      <ShaderLayer source={img('hero_a.png')} style={la.style as StyleName} fit="contain" view={va} scale={la.scale} palette={la.palette?.(C)} />
    </AbsoluteFill>,
    // 03 the swarm: the crop rides on the nearest bell
    <AbsoluteFill key="2" style={{background: C.ink}}>
      <ClipFx clip="clip_bloom.mp4" at={surge(44, 86)} mode={n === 1 || n === 3 ? 'plate' : 'grade'} view={clipView(2, [0.47, lerp(0.8, 0.16, clamp01((surge(44, 86) - 44) / 42))], 0.4, n === 2 ? 1.45 : 1.9)} gain={1.12} gamma={0.92} limeT={0.2} cell={10} />
      {BIG[n] === 2 ? (
        <Svg>
          {floor('l', 650, 800)}
          {word(2, 'LIGHT', 866, 300)}
        </Svg>
      ) : null}
    </AbsoluteFill>,
    // 04 hero_b
    <AbsoluteFill key="3" style={{background: C[lb.ground]}}>
      <Svg>
        <path d={rays(LB[0], LB[1], 170, 1900, 44, 17 + n, [1.2, 4.4])} fill={lb.ground === 'base' ? C.primary : mix(C.primary, C.ink, 0.35)} />
        {big ? <circle cx={LB[0]} cy={LB[1]} r={176 + 60 * env(f, beats, 0.5)} fill={C.base} stroke={C.ink} strokeWidth={5} /> : null}
      </Svg>
      {lb.style === 'print' ? (
        <ClipFx image="hero_b.png" mode="benday" view={vb} cell={9} gain={1.9} gamma={0.8} />
      ) : (
        <ShaderLayer source={img('hero_b.png')} style={lb.style} fit="contain" view={vb} scale={lb.scale} palette={lb.palette?.(C)} />
      )}
      <ShaderLayer source={img('hero_b.png')} style="none" fit="contain" view={vb} outside={false} lens={{shape: 'rect', cx: LB[0] / W, cy: LB[1] / H, rx: (61 * vb.zoom) / W, ry: (54 * vb.zoom) / H, angle: vb.rot}} />
      {big ? (
        <Svg>
          {floor('n', 660, 770)}
          {word(3, 'NAME?', 866, 300)}
        </Svg>
      ) : null}
    </AbsoluteFill>,
  ];
  const furniture = f < 0 ? 0 : 1 - out;

  return (
    <AbsoluteFill style={{background: C.base, overflow: 'hidden'}}>
      <Svg>
        <path d={dotPath({box: [0, 0, W, H], cell: 24, tone: () => 0.06})} fill={C.ink} />
      </Svg>
      <Shake hits={beats} amp={f < 0 ? 0 : 14 * (1 - out)} seed={38} overscan={1.01}>
        {panels.map((p, i) => {
          if (p.b - p.a < 1.5) return null;
          // number tag: centred on what can be seen of the panel at that height, smaller where the panel is narrow
          const y = 128;
          const [va0, vb0] = [Math.max(0, ed[i] + gap / 2 + SLANT * (H / 2 - y)), Math.min(W, ed[i + 1] - gap / 2 + SLANT * (H / 2 - y))];
          const ts = Math.min(1, (vb0 - va0 - 26) / 136);
          const tx = Math.min(Math.max((va0 + vb0) / 2, va0 + 13 + 68 * ts), vb0 - 13 - 68 * ts);
          const dark = i === 1 || i === 3;
          return (
            <AbsoluteFill key={i} style={{transform: `translate(${-SLANT * p.dy}px, ${p.dy}px)`}}>
              <AbsoluteFill style={{clipPath: slice(p.a, p.b)}}>
                {body[i]}
                <Svg>
                  <g transform={`translate(${tx} ${y}) scale(${ts}) skewX(${SKEW})`}>
                    <rect x={-58} y={-46} width={116} height={92} fill={dark ? C.ink : C.base} stroke={dark ? C.base : C.ink} strokeWidth={3} />
                    <Big text={`0${i + 1}`} box={[0, -32, null, 64]} align="c" fill={dark ? C.base : C.ink} />
                  </g>
                  {[p.a, p.b].map((x, j) => (
                    <line key={j} x1={x + (SLANT * H) / 2} y1={0} x2={x - (SLANT * H) / 2} y2={H} stroke={C.ink} strokeWidth={11} />
                  ))}
                </Svg>
              </AbsoluteFill>
            </AbsoluteFill>
          );
        })}
      </Shake>
      {/* sheet furniture stays still while the cuts move */}
      <Svg style={{opacity: furniture}}>
        <rect x={0} y={H - 44} width={W} height={44} fill={C.ink} />
        <line x1={0} x2={W} y1={H - 45} y2={H - 45} stroke={C.base} strokeWidth={2} />
        <Ticks x={0} y={H - 44} len={W} step={16} color={rgba(C.base, 0.9)} size={[7, 14]} shift={f * 7 + 160 * env(f, beats, 0.25)} />
        {[46, W - 46].map((x) => (
          <Reg key={x} x={x} y={40} color={C.accent} r={12} sw={2.4} />
        ))}
      </Svg>
      <Mono at={[54, H - 27]} size={14} weight={600} color={C.base} track={0.2} style={{opacity: furniture}}>
        {`IDENTIFY   ${['−·−· −−·−', 'DIVER ADS-07', 'LAMP 05  12 kHz', 'NAME?'][n]}`}
      </Mono>
      <Mono at={[W - 54, H - 27]} right size={14} weight={600} color={C.base} track={0.2} style={{opacity: furniture}}>{'ECHO 208 / 208   −10 994 m'}</Mono>
      {out > 0.2 ? (
        <Svg style={{opacity: clamp01((out - 0.2) * 2)}}>
          <InkBar x={W / 2 - 60} y={H / 2 - 12} s={24} colors={[C.ink, mix(C.ink, C.primary, 0.5), C.primary, mix(C.primary, C.base, 0.5), C.accent]} />
        </Svg>
      ) : null}
      <ImpactFrames at={beats.slice(1).map((b) => b + lead)} mode="duotone" length={1} />
    </AbsoluteFill>
  );
};
