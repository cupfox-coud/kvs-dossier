// FATHOM · 3D · the second sandwich (bar 11.5 to 14.5), six beats in one push:
//   cut    full figure, the figures of the depth standing in the water behind her
//   hit 1  the camera slams to the waist; hit 2 throws her to the left and an x-ray band (teal sheet, blueprint) crosses her
//   crack  the picture breaks along the slant that 3E is built on; slices slide apart until the cut
// Z-Back clip_trench (graded, gained, extra shafts) / Z-Mid-Behind 10994 lit by her lamp and catching her shadow + floor ring /
// Z-Mid-Hero hero_b relit from the lantern / Z-Front snow, notation, lead line, HUD.
import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {clamp01, Ease, hash2, img, ImpactFrames, lerp, mix, prog, ratchet, rgba, SandwichStage, ShaderLayer, Shake, speedRamp, useBeat, useTheme} from '@arsenal';
import {ClipFx, LitHero} from './fx';
import type {View} from './fx';
import {aim, Big, BigClip, Border, dotPath, EdgeScreen, env, H, HB, land, Mono, rays, Scale, Snow, Svg, Ticks, W, widthAt} from './kit';
import {REEL, REEL_DIR, reel, SLANT, slice} from './slant';

type Cam = {hx: number; hy: number; hz: number; hr: number; nx: number; ny: number; nw: number; bx: number; by: number; bz: number};
const FAR: Cam = {hx: 0.622, hy: 0.4, hz: 0.82, hr: 0.09, nx: 430, ny: 330, nw: 1270, bx: 0, by: 0.02, bz: 1.02};
const A: Cam = {hx: 0.603, hy: 0.336, hz: 1.08, hr: 0.03, nx: 246, ny: 226, nw: 1650, bx: 0, by: 0, bz: 1.1};
const B: Cam = {hx: 0.652, hy: 0.392, hz: 1.44, hr: -0.035, nx: -78, ny: 128, nw: 2110, bx: -0.02, by: -0.03, bz: 1.3};
const C0: Cam = {hx: 0.33, hy: 0.372, hz: 1.36, hr: 0.045, nx: -44, ny: 156, nw: 2000, bx: 0.03, by: -0.02, bz: 1.22};
const blend = (a: Cam, b: Cam, p: number): Cam => {
  const o = {} as Cam;
  for (const k of Object.keys(a) as (keyof Cam)[]) o[k] = lerp(a[k], b[k], p);
  return o;
};
// text, x, y, size, depth: placed in the open water above and below the figures
const NOTES: [string, number, number, number, number][] = [
  ['P = ρgh', 560, 196, 62, 1],
  ['∮ p dA', 1640, 226, 74, 1.3],
  ['λ = c / f', 232, 968, 54, 0.9],
  ['∂η/∂t', 1500, 1004, 66, 1.2],
];
const RAMP = {hit: 0.24, drift: 0.2};
const camera = (f: number, hits: number[], len: number): Cam => {
  if (f < hits[0]) return blend(FAR, A, speedRamp((f + 1.5) / hits[0], RAMP));
  if (f < hits[1]) return blend(blend(FAR, A, 1), B, speedRamp((f - hits[0] + 1.5) / (hits[1] - hits[0]), RAMP));
  return blend(B, C0, speedRamp((f - hits[1] + 1.5) / (len - hits[1]), RAMP));
};

const Scene: React.FC<{f: number; len: number; hits: number[]; beats: number[]; crack: number}> = ({f, len, hits, beats, crack}) => {
  const theme = useTheme();
  const C = theme.palette;
  const beat = useBeat();
  const c = camera(f, hits, len);
  const v: View = aim({src: HB.helmet, at: [c.hx, c.hy], zoom: c.hz, rot: c.hr, ta: HB.ta});
  const L = land(v, HB.lamp, HB.ta);
  const nh = c.nw / widthAt('10994', 1, theme.fonts.display);
  const box: [number, number, number, number] = [c.nx, c.ny, c.nw, nh];
  const pulse = env(f, beats, 0.16);
  const hit = env(f, [0, ...hits], 0.34);
  let n = 0;
  for (let i = 0; i < beats.length; i++) if (f >= beats[i]) n = i;
  const q = clamp01((f - beats[n]) / ((beats[n + 1] ?? len) - beats[n]));
  const at = 6 + 15 * (n + 0.6 * Ease.quartOut(q) + 0.4 * q);
  // the x-ray band, thrown in on hit 2
  const b = f - hits[1];
  const bx = lerp(2500, 792, speedRamp((b + 1.5) / (len - hits[1]), {hit: 0.3, drift: 0.07}));
  const bw = 400;
  const glow = useMemo(() => dotPath({box: [0, 0, 900, 900], cell: 15, ang: 0.5236, tone: (x, y) => Math.pow(clamp01(1 - Math.hypot(x - 450, y - 450) / 330), 1.7) * 0.7}), []);
  const deep = `c3d-deep-${crack}`;
  const wordClip = `c3d-num-${crack}`;
  const floorY = 1004;
  const floorX = c.hx * W + 40;
  const spin = ratchet(beat, 0.5, 6);

  return (
    <SandwichStage
      camera={{x: 0, y: 0, zoom: 1}}
      drift={9}
      breathe={0}
      rim={null}
      seed={44}
      back={
        <AbsoluteFill style={{background: C.ink}}>
          {/* on the one-frame duotone hits the water goes to solid ink: crushed to two inks, the dark clip breaks into compression blocks */}
          <ClipFx clip="clip_trench.mp4" at={at} mode="grade" view={{x: c.bx, y: c.by, zoom: c.bz}} gain={hits.includes(f) ? 0.4 : 1.75} gamma={0.86} lime={0} />
          <Svg style={{mixBlendMode: 'screen'}}>
            {[0, 1, 2, 3, 4].map((i) => {
              const x = 900 + i * 260 + 30 * Math.sin(f / 21 + i * 2);
              const w = 60 + 90 * hash2(i, 4);
              return <path key={i} d={`M${x} -40L${x + w} -40L${x - 620 + w * 1.9} 1120L${x - 700} 1120Z`} fill={C.primary} fillOpacity={(0.1 + 0.12 * hash2(i, 8)) * (1 + 0.8 * pulse)} />;
            })}
          </Svg>
        </AbsoluteFill>
      }
      midBehind={
        <AbsoluteFill>
          <Svg>
            <defs>
              <linearGradient id={deep} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={C.base} />
                <stop offset="0.5" stopColor={C.base} />
                <stop offset="0.78" stopColor={mix(C.primary, C.base, 0.35)} />
                <stop offset="1" stopColor={mix(C.ink, C.primary, 0.7)} />
              </linearGradient>
              <BigClip id={wordClip} text="10994" box={box} />
            </defs>
            {/* ring on the sea floor: the sounding, seen in perspective */}
            <g transform={`translate(${floorX} ${floorY}) scale(1 0.25)`}>
              <Scale cx={0} cy={0} r={780 * (0.75 + 0.25 * c.hz)} inner={640} color={rgba(C.base, 0.75)} turn={spin} sw={2.2} />
              {beats.map((h, i) => {
                const g = f - h;
                if (g < 0 || g > 26) return null;
                const r = 900 * Ease.expoOut(clamp01((g + 1) / 22));
                return <circle key={i} r={r} fill="none" stroke={C.accent} strokeWidth={9 * (1 - g / 27)} strokeOpacity={1 - g / 27} />;
              })}
            </g>
            {/* below sea level: the minus belongs to the figures */}
            <rect x={c.nx - c.nw * 0.104} y={c.ny + nh * 0.47} width={c.nw * 0.078} height={nh * 0.106} fill={C.base} />
            <g clipPath={`url(#${wordClip})`}>
              <rect x={c.nx - 20} y={c.ny - 20} width={c.nw + 40} height={nh + 40} fill={`url(#${deep})`} />
              <g transform={`translate(${L[0] - 450 * (0.9 + 0.35 * pulse)} ${L[1] - 450 * (0.9 + 0.35 * pulse)}) scale(${0.9 + 0.35 * pulse})`}>
                <path d={glow} fill={C.accent} />
              </g>
            </g>
          </Svg>
          {/* her shadow falls on the figures only */}
          <AbsoluteFill style={{clipPath: `url(#${wordClip})`}}>
            <LitHero hero="b" view={{...v, x: v.x + 52 / W / c.hz, y: v.y + 40 / H / c.hz}} flat={mix(C.ink, C.primary, 0.5)} sway={9} />
          </AbsoluteFill>
        </AbsoluteFill>
      }
      hero={
        <AbsoluteFill>
          <LitHero
            hero="b"
            view={v}
            lamp={1.15 + 0.5 * pulse}
            reach={0.19 + 0.05 * pulse}
            lampZ={0.1}
            keyFrom={[0.72, -0.69]}
            keyAmt={0.95}
            shade={0.7}
            deep={0.5}
            grade={0.62}
            sway={9}
            swing={[0.012 * Math.sin(f / 26 + 1) - 0.02 * hit, 0.006 * Math.cos(f / 31)]}
            cell={6.5}
          />
        </AbsoluteFill>
      }
      front={
        <AbsoluteFill>
          {/* x-ray band */}
          {b >= 0 ? (
            <AbsoluteFill>
              <AbsoluteFill style={{clipPath: slice(bx - bw / 2, bx + bw / 2)}}>
                <AbsoluteFill style={{background: C.primary}} />
                <Svg>
                  <defs>
                    <pattern id={`c3d-grid-${crack}`} width={40} height={40} patternUnits="userSpaceOnUse" patternTransform={`translate(0 ${-f * 1.6})`}>
                      <path d="M40 0H0V40" fill="none" stroke={C.base} strokeWidth={1} strokeOpacity={0.4} />
                    </pattern>
                  </defs>
                  <rect width={W} height={H} fill={`url(#c3d-grid-${crack})`} />
                  <Big text="10994" box={box} fill={C.ink} />
                </Svg>
                <ShaderLayer source={img('hero_b.png')} style="blueprint" fit="contain" view={v} scale={8} palette={{primary: mix(C.primary, C.ink, 0.35)}} />
              </AbsoluteFill>
              <Svg>
                {[-1, 1].map((s) => {
                  const x = bx + (s * bw) / 2;
                  return <line key={s} x1={x + (SLANT * H) / 2} y1={0} x2={x - (SLANT * H) / 2} y2={H} stroke={s < 0 ? C.accent : C.base} strokeWidth={s < 0 ? 7 : 4} />;
                })}
              </Svg>
            </AbsoluteFill>
          ) : null}
          <Snow f={f} n={58} seed={21} color={C.base} rise={1.2} pan={-c.hx * 260} />
          {/* notation adrift in front of the lens: sharp, near, thrown out of the frame by every slam */}
          <Svg>
            {NOTES.map(([txt, x, y, size, z], i) => {
              const away = (c.hz - A.hz) * 2600 * z;
              const px = x + (x - W * 0.5 > 0 ? 1 : -1) * away + 14 * Math.sin(f / 23 + i * 1.7);
              return (
                <text key={txt} x={px} y={y - f * 0.9 * z} textAnchor="middle" fontFamily={theme.fonts.serif} fontStyle="italic" fontWeight={600} fontSize={size} fill={C.base} stroke={C.ink} strokeWidth={size * 0.12} paintOrder="stroke" strokeLinejoin="round">
                  {txt}
                </text>
              );
            })}
          </Svg>
        </AbsoluteFill>
      }
    />
  );
};

/** Instruments: they belong to the glass, not to the water, so they do not shake with the stage. */
const Hud: React.FC<{f: number; len: number; hits: number[]; beats: number[]}> = ({f, len, hits, beats}) => {
  const C = useTheme().palette;
  const c = camera(f, hits, len);
  const v = aim({src: HB.helmet, at: [c.hx, c.hy], zoom: c.hz, rot: c.hr, ta: HB.ta});
  const L = land(v, HB.lamp, HB.ta);
  const r = 96 * c.hz * (1 + 0.5 * env(f, beats, 0.5));
  const on = prog(f, 3, 8, Ease.expoOut);
  const burst = env(f, hits, 0.75);
  const tag: React.CSSProperties = {background: C.ink, border: `1.4px solid ${C.base}`, padding: '6px 12px 5px'};
  const right = L[0] > W / 2;
  const tx = right ? Math.max(84, L[0] - r - 372) : L[0] - r;
  const ty = right ? L[1] + r * 0.2 : Math.min(H - 190, L[1] + r * 1.15 + 26);
  return (
    <AbsoluteFill>
      <EdgeScreen o={0.85} />
      {burst > 0.12 ? (
        <Svg>
          <path d={rays(L[0], L[1], 300 + 420 * (1 - burst), 2300, 64, 9 + hits.filter((h) => f >= h).length, [0.3, 1.5 * burst + 0.3])} fill={C.base} fillOpacity={0.9} />
        </Svg>
      ) : null}
      <Border color={rgba(C.base, 0.85)} shift={f * 2.4} labels={false} />
      <Svg>
        <g stroke={C.base} strokeWidth={3} fill="none" opacity={on}>
          {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy], i) => (
            <path key={i} d={`M${L[0] + sx * r} ${L[1] + sy * (r * 1.16 - 30)}V${L[1] + sy * r * 1.16}H${L[0] + sx * (r - 30)}`} />
          ))}
        </g>
        {right ? <line x1={tx + 250} x2={L[0] - r} y1={ty + 18} y2={ty + 18} stroke={C.base} strokeWidth={2} opacity={on} /> : null}
        {/* depth rule on the right edge, running past a fixed pointer */}
        <rect x={W - 92} y={150} width={52} height={H - 300} fill={C.ink} stroke={C.base} strokeWidth={1.6} />
        <Ticks x={W - 88} y={150} len={H - 300} step={13} vertical color={C.base} size={[14, 30]} shift={f * 4 + 120 * env(f, hits, 0.2)} sw={1.6} />
        <path d={`M${W - 100} ${H / 2 - 13}L${W - 78} ${H / 2}L${W - 100} ${H / 2 + 13}Z`} fill={C.accent} />
      </Svg>
      <Mono at={[tx, ty]} size={14} weight={600} color={C.base} track={0.12} style={{...tag, opacity: on}}>{`LAMP 05\n${(1086 - 0.4 * (f % 3)).toFixed(1)} bar   2.5 °C`}</Mono>
      <Mono at={[W - 112, H / 2 - 17]} right size={17} weight={600} color={C.ink} track={0.08} style={{background: C.base, padding: '3px 11px 3px'}}>{'−10 994 m'}</Mono>
      <Mono at={[60, 56]} size={14} weight={600} color={C.base} style={tag}>{'SIRENA DEEP → CHALLENGER DEEP\nBEARING 214°   DRIFT 0.3 kn'}</Mono>
    </AbsoluteFill>
  );
};

export const ShotSandwich: React.FC<{len: number; hits: number[]; crack: number; beats: number[]}> = ({len, hits, crack, beats}) => {
  const f = useCurrentFrame();
  const C = useTheme().palette;
  const g = f - crack;
  const whole = (key: number) => (
    <AbsoluteFill key={key}>
      <Shake hits={[0, ...hits, crack]} amp={15} seed={37} overscan={1.02}>
        <Scene f={f} len={len} hits={hits} beats={beats} crack={key} />
      </Shake>
      <Hud f={f} len={len} hits={hits} beats={beats} />
    </AbsoluteFill>
  );
  if (g < 0)
    return (
      <AbsoluteFill style={{background: C.ink, overflow: 'hidden'}}>
        {whole(0)}
        <ImpactFrames at={hits} mode="duotone" length={1} />
      </AbsoluteFill>
    );
  // the crack: a jump on the beat, a creep, then every slice runs out of the frame with the next panel right behind it
  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      {[0, 1].map((w) => {
        const dy = REEL_DIR[w] * reel(f - len, len - crack, w);
        if (Math.abs(dy) > H + 30) return null;
        return (
          <AbsoluteFill key={w} style={{transform: `translate(${-SLANT * dy}px, ${dy}px)`}}>
            <AbsoluteFill style={{clipPath: slice(REEL[w] + 5, REEL[w + 1] - 5, REEL[w + 2] + 5, REEL[w + 3] - 5)}}>{whole(w)}</AbsoluteFill>
          </AbsoluteFill>
        );
      })}
    </AbsoluteFill>
  );
};
