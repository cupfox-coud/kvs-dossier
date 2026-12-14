// FATHOM · ACT 2 · 2B "the sounder" (f330-405). One SandwichStage, printed twice with the SAME camera:
//   the painting   trench / giant FATHOM + sonar halo / hero cutout / snow + call-outs
//   the drawing    the same four layers as an engineering blueprint, seen only inside a band that steps down the suit
// Same component, same view, same frame: the lens registers with the cutout by construction.
// She is lit, not outlined: LitHero relights the cutout from her own lantern (lime on glove and hip), a thin rim only on
// the side of the light shaft, and the lantern throws her hard shadow onto the letters, on nothing else.
// Behind the band the solid letters stay as outlines and each suit part keeps the call-out the scan gave it.
import React, {useId} from 'react';
import {AbsoluteFill} from 'remotion';
import {
  Bokeh,
  Ease,
  Halo,
  KineticLine,
  Media,
  SandwichStage,
  ShaderLayer,
  TacticalHUD,
  clamp01,
  img,
  lerp,
  microDrift,
  mix,
  prog,
  punch,
  rgba,
  speedRamp,
  stagger,
  useTheme,
} from '@arsenal';
import {NeatLine, SonarPings} from '../act1/Chart';
import {LitHero} from '../act3/fx';
import {HA, aim as aimArt} from '../act3/kit';
import {DepthGauge} from './Furniture';
import {DotFade, Lane, Rise} from './Field';
import {H, Pt, W} from './track';
import {T2, barAt, env, metres, speedAt} from './clock';

const HERO = img('hero_a.png');
const PLATE = img('plate_trench.jpg');
const ASPECT = 797 / 1536;
const BOX = {x: 0.528, y: 1.1, height: 1.17, anchor: 'bottom' as const}; // she stays over the H for the whole hold
const HH = H * BOX.height;
const HW = HH * ASPECT;
const TOP = H * BOX.y - HH;

/** Point of the cutout (fractions of the PNG) -> px in the hero layer. */
const on = (u: number, v: number): Pt => [W * BOX.x + (u - 0.5) * HW, TOP + v * HH];
const VISOR = on(0.527, 0.287);
const LANTERN = on(0.865, 0.665);

type Shot = {f: number; t: T2; depth: number};

/** Centre of the band (fraction of the frame height): it slams to the next suit part on every half-beat. */
const STOPS = [-0.32, 0.25, 0.44, 0.7, 0.93, 1.4];
const BAND = 0.3;
const TILT = -0.11; // radians
export const bandAt = (f: number, t: T2) => {
  let y = STOPS[0];
  t.steps.forEach((s, i) => {
    if (i + 1 < STOPS.length) y += (STOPS[i + 1] - STOPS[i]) * speedRamp((f - s + 2) / 9, {hit: 0.62, drift: 0.14});
  });
  return y;
};

const MID = 0.52; // parallax of the mid-behind layer (halo)
const WORD_Z = 0.25; // the word hangs just in front of the far wall, so F and M only kiss the frame edges

const cameraAt = (f: number, t: T2) => {
  const truck = speedRamp((f - t.b + 7) / (t.dive - t.b + 7), {hit: 0.34, drift: 0.34});
  const dive = prog(f, t.dive, t.c - t.dive - 1, Ease.quartIn);
  const settle = 1 - Math.pow(1 - dive, 2.5); // the aim runs just ahead of the fall, so the loose hose ends leave upwards
  const zoom = (1.008 + 0.034 * truck) * punch(f, [t.ping, t.scan, t.dive], 0.03, 0.3);
  const fall = 1 + 2.5 * dive; // the dive is applied inside the layers, so art and rim light are re-drawn at full size
  const pan = lerp(-170, 100, truck);
  // the dive ends with the visor in the middle of the frame
  const px = (VISOR[0] - W / 2) * zoom * fall;
  const py = (VISOR[1] - H / 2) * zoom * fall;
  return {
    x: lerp(pan, px, settle),
    y: lerp(lerp(44, -18, truck), py, settle),
    zoom,
    rot: lerp(lerp(-2.2, 0.8, truck), 0, settle),
    fall,
    word: pan * (MID - WORD_Z) * (1 - settle), // px the word is carried back inside the mid-behind layer
  };
};

// ------------------------------------------------------------------ layers of the painting
const Trench: React.FC<{camX: number; camY: number; print?: boolean}> = ({camX, camY, print = false}) => {
  const theme = useTheme();
  const P = theme.palette;
  const plate = (scale: number, dx: number, dy: number, style: React.CSSProperties) => (
    <AbsoluteFill style={style}>
      <AbsoluteFill style={{transform: `translate(${dx}px, ${dy}px) scale(${scale})`}}>
        <Media source={PLATE} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
  const wall = (side: 'l' | 'r'): React.CSSProperties => {
    const m = side === 'l' ? 'linear-gradient(90deg, #000 0%, #000 15%, transparent 25%)' : 'linear-gradient(270deg, #000 0%, #000 14%, transparent 25%)';
    return {maskImage: m, WebkitMaskImage: m, filter: 'brightness(0.7) contrast(1.15)'};
  };
  if (print)
    return (
      <AbsoluteFill style={{background: mix(P.primary, P.ink, 0.6)}}>
        <AbsoluteFill style={{transform: `translate(0px, ${-0.052 * H}px) scale(1.15)`, opacity: 0.75}}>
          <ShaderLayer source={PLATE} style="blueprint" palette={{primary: mix(P.primary, P.ink, 0.45)}} scale={9} />
        </AbsoluteFill>
      </AbsoluteFill>
    );
  return (
    <AbsoluteFill style={{background: P.ink}}>
      {plate(1.15, 0, -0.052 * H, {filter: 'brightness(1.08) contrast(1.06)'})}
      {/* nearer cliffs: the same rock, closer, sliding faster than the far wall */}
      {plate(1.42, -camX * 0.42 - 150, 40 - camY * 0.5, wall('l'))}
      {plate(1.42, -camX * 0.42 + 160, 30 - camY * 0.5, wall('r'))}
    </AbsoluteFill>
  );
};

/** Light standing in the water behind her: hard shafts, halftone edge, no haze. */
const Shafts: React.FC<{f: number}> = ({f}) => {
  const theme = useTheme();
  const P = theme.palette;
  const sway = 1.6 * Math.sin(f / 26);
  return (
    <AbsoluteFill style={{mixBlendMode: 'screen', maskImage: 'linear-gradient(180deg, #000 0%, transparent 78%)', WebkitMaskImage: 'linear-gradient(180deg, #000 0%, transparent 78%)'}}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        {[
          [820, 120, 260, 0.3],
          [1010, 70, 170, 0.22],
          [1230, 170, 330, 0.26],
          [620, 60, 150, 0.16],
        ].map(([x, a, b, o], i) => (
          <polygon key={i} points={`${x},-60 ${x + a},-60 ${x + a - 140 + b + sway * 22},${H} ${x - 180 + sway * 22},${H}`} fill={P.primary} fillOpacity={o} />
        ))}
      </svg>
    </AbsoluteFill>
  );
};

/**
 * FATHOM as one SVG shape: solid letters, outlines and the clip that catches her shadow share the same geometry.
 * Anton sets it 3.011 em wide: 0.59 of the frame height fills the width exactly; the caps are stretched to 800 px.
 */
const GLYPHS = [...'FATHOM'];
const WORD = {size: 0.59 * H, y: 0.515 * H, stretch: 1.46};
let fontBox: {adv: number[]; asc: number; desc: number} | null = null;
const measure = (family: string) => {
  if (fontBox) return fontBox;
  const c = document.createElement('canvas').getContext('2d')!;
  c.font = `400 1000px ${family}`;
  const m = c.measureText('FATHOM');
  fontBox = {adv: GLYPHS.map((g) => c.measureText(g).width / 1000), asc: m.fontBoundingBoxAscent / 1000, desc: m.fontBoundingBoxDescent / 1000};
  return fontBox;
};
/** The six letters: they grow out of their base line one after another while the strips still roll. */
const Letters: React.FC<{f: number; start: number; fill?: string; stroke?: string}> = ({f, start, fill = 'none', stroke}) => {
  const family = useTheme().fonts.display;
  const {adv, asc, desc} = measure(family);
  const fs = WORD.size;
  const foot = ((0.86 - asc + desc) / 2) * fs; // the point they grow from
  let x = W / 2 - (adv.reduce((a, b) => a + b, 0) * fs) / 2;
  const y = WORD.y + (WORD.stretch * fs * (asc - desc)) / 2;
  return (
    <>
      {GLYPHS.map((g, i) => {
        const p = stagger(f, i, start, 2, 16, Ease.expoOut);
        const tx = x;
        x += adv[i] * fs;
        if (p < 0.02) return null;
        return (
          <text key={i} transform={`translate(${tx} ${y}) scale(1 ${WORD.stretch}) translate(0 ${(1 - p) * fs * 0.9 + foot}) scale(1 ${0.4 + 0.6 * p}) translate(0 ${-foot})`} fontFamily={family} fontSize={fs} fill={fill} stroke={stroke} strokeWidth={stroke ? fs * 0.012 : 0}>
            {g}
          </text>
        );
      })}
    </>
  );
};

// ------------------------------------------------------------------ notes (hero space, drawn in both prints)
/** Call-out: the leader has an ink casing and ends on an ink plate, so no letter outline ever runs through the text. */
const Callout: React.FC<{at: Pt; to: Pt; p: number; title: string; lines: string[]}> = ({at, to, p, title, lines}) => {
  const theme = useTheme();
  const P = theme.palette;
  if (p <= 0.001) return null;
  const right = to[0] >= at[0];
  const mx = at[0] + (to[0] - at[0]) * 0.42;
  const len = Math.hypot(mx - at[0], to[1] - at[1]) + Math.abs(to[0] - mx);
  const d = `M ${at[0]} ${at[1]} L ${mx} ${to[1]} L ${to[0]} ${to[1]}`;
  const dash = `${len * Math.min(1, p * 1.25)} 4000`;
  const shut = `${(100 * (1 - p)).toFixed(2)}%`;
  return (
    <>
      <svg width={W} height={H} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
        <path d={d} fill="none" stroke={P.ink} strokeWidth={7} strokeDasharray={dash} />
        <path d={d} fill="none" stroke={P.base} strokeWidth={2} strokeDasharray={dash} />
        <circle cx={at[0]} cy={at[1]} r={10 + 16 * (1 - p)} fill="none" stroke={P.base} strokeWidth={2} />
        <circle cx={at[0]} cy={at[1]} r={3.4} fill={P.base} />
      </svg>
      <div
        style={{
          position: 'absolute',
          [right ? 'left' : 'right']: right ? to[0] : W - to[0],
          top: to[1] - 30,
          background: P.ink,
          padding: '8px 20px 11px',
          [right ? 'borderLeft' : 'borderRight']: `5px solid ${P.base}`,
          textAlign: right ? 'left' : 'right',
          whiteSpace: 'pre',
          clipPath: right ? `inset(0 ${shut} 0 0)` : `inset(0 0 0 ${shut})`,
        }}
      >
        <div style={{fontFamily: theme.fonts.sans, fontWeight: 700, fontSize: 32, lineHeight: '40px', letterSpacing: '0.06em', color: P.base}}>{title}</div>
        <div style={{fontFamily: theme.fonts.mono, fontSize: 13, letterSpacing: '0.16em', lineHeight: 1.6, color: P.base}}>{lines.join('\n')}</div>
      </div>
    </>
  );
};

/**
 * Dimension line that is measured by the band: it grows with the scan and the figure counts with it. It stands inside
 * the right leg of the A (clear of every outline) and runs on behind the depth gauge, whose top edge is `foot`.
 */
const HeightLine: React.FC<{scan: number; foot: number; p: number}> = ({scan, foot, p}) => {
  const theme = useTheme();
  const P = theme.palette;
  const [x, y0] = on(-0.19, 0.222);
  const [, y1] = on(0, 0.955);
  const y = Math.max(y0, Math.min(y1, scan));
  if (y <= y0 + 2 || p <= 0.01) return null;
  const k = (y - y0) / (y1 - y0);
  const end = y0 + (Math.min(y, foot) - y0) * p;
  const ticks = Math.floor((end - y0) / 22);
  return (
    <AbsoluteFill>
      <svg width={W} height={H} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
        <g stroke={P.ink} strokeWidth={7} fill="none">
          <line x1={x} y1={y0} x2={x} y2={end} />
          <line x1={x - 16} y1={y0} x2={x + 190 * p} y2={y0} />
        </g>
        <g stroke={P.base} strokeWidth={2} fill="none">
          <line x1={x} y1={y0} x2={x} y2={end} />
          <line x1={x - 16} y1={y0} x2={x + 190 * p} y2={y0} strokeWidth={1.4} />
          {y < foot || p < 1 ? <line x1={x - 16} y1={end} x2={x + 16} y2={end} /> : null}
          {Array.from({length: ticks}).map((_, i) => (
            <line key={i} x1={x} y1={y0 + i * 22} x2={x - (i % 5 ? 7 : 14)} y2={y0 + i * 22} strokeWidth={i % 5 ? 1 : 2} />
          ))}
        </g>
      </svg>
      <div style={{position: 'absolute', right: W - (x - 1), top: y0 + 10, background: P.ink, padding: '7px 12px 6px', fontFamily: theme.fonts.display, fontSize: 36, lineHeight: 1, color: P.base, whiteSpace: 'nowrap', clipPath: `inset(0 0 0 ${(100 * (1 - p)).toFixed(2)}%)`}}>{`${metres(2140 * k)} mm`}</div>
    </AbsoluteFill>
  );
};

const GAUGE = {left: 74, bottom: 74, height: 150};
const EDGE_LANES: Lane[] = [
  {x: 130, z: 4.6, gap: 700, kind: 'sounding'},
  {x: 1660, z: 4, gap: 620, kind: 'sounding'},
];

/** `rolling`: this copy is one drum of the odometer roll. Its shadow waits: 5 copies would need 5 more canvases. */
export const Sandwich: React.FC<Shot & {rolling?: boolean}> = ({f, t, depth, rolling = false}) => {
  const theme = useTheme();
  const P = theme.palette;
  const letterClip = `fathom-${useId().replace(/:/g, '')}`;
  const {word: carry, fall, ...camera} = cameraAt(f, t);
  const band = bandAt(f, t);
  const scanning = f >= t.scan - 2 && f <= t.dive + 7;
  const gone = prog(f, t.dive - 1, 5, Ease.quartIn); // the notes fold away before the dive moves anything
  /** Dive scale of a layer at parallax `m`: near layers grow faster, as in the stage itself. */
  const dive = (m: number): React.CSSProperties => ({transform: `scale(${1 + (fall - 1) * (0.55 + 0.45 * m)})`});
  const stage = {
    camera,
    depth: {back: 0.26, midBehind: MID, hero: 1, front: 1}, // front rides with the hero; snow adds its own parallax
    heroBox: BOX,
    breathe: 0,
    drift: 7,
    seed: 23,
  };
  // the line where solid letters turn to outline hides behind the band
  const cut = clamp01(band) * 100;
  const tilt = Math.tan(TILT) * (W / 2);
  const halfPx = (BAND / 2) * H;
  const by = band * H;
  const poly = `polygon(0px ${by - halfPx - tilt}px, ${W}px ${by - halfPx + tilt}px, ${W}px ${by + halfPx + tilt}px, 0px ${by + halfPx - tilt}px)`;
  const word = (mode: 'solid' | 'outline', color = P.base) => (
    <AbsoluteFill style={{transform: `translateX(${carry}px)`}}>
      <svg width={W} height={H} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
        <Letters f={f} start={t.b - 9} {...(mode === 'solid' ? {fill: color} : {stroke: color})} />
      </svg>
    </AbsoluteFill>
  );
  const halo = (accent: string, text: string) => (
    <Halo size={1.02} cx={BOX.x + 0.02} cy={0.31} rings={4} color={rgba(P.base, 0.78)} accent={accent} start={t.b - 12} spin={0.2} ticks={96} text={text} />
  );
  // one call-out per stop of the band, landing on the half-beat. They ride on the hero (the stage's own transform for
  // depth 1) but are drawn last, so neither the band nor its ruler ever runs through the text.
  const d = microDrift(f, stage.drift, 110, stage.seed);
  const sway = {x: camera.x + d.x, y: camera.y + d.y, r: camera.rot + d.r};
  const k1 = camera.zoom * fall;
  const rad = (sway.r * Math.PI) / 180;
  // a point of the hero layer -> the frame, and back
  const toFrame = ([x, y]: Pt): Pt => {
    const [px, py] = [(x - W / 2) * k1, (y - H / 2) * k1];
    return [W / 2 + px * Math.cos(rad) - py * Math.sin(rad) - sway.x, H / 2 + px * Math.sin(rad) + py * Math.cos(rad) - sway.y];
  };
  const toHero = ([sx, sy]: Pt): Pt => {
    const x = sx - W / 2 + sway.x;
    const y = sy - H / 2 + sway.y;
    return [W / 2 + (x * Math.cos(rad) + y * Math.sin(rad)) / k1, H / 2 + (y * Math.cos(rad) - x * Math.sin(rad)) / k1];
  };
  // The shaders draw her straight onto the frame at full size, however deep the dive: the canvas undoes the transform of
  // the stage layer it lives in, and `art` carries the whole camera instead.
  const at = toFrame(on(HA.helmet[0], HA.helmet[1]));
  const art = aimArt({src: HA.helmet, at: [at[0] / W, at[1] / H], zoom: BOX.height * k1, rot: rad, ta: HA.ta});
  const unstage = (m: number, inner: number, shift = 0): React.CSSProperties => {
    const s = 0.55 + 0.45 * m;
    return {transform: `translateX(${-shift}px) scale(${1 / ((1 + (camera.zoom - 1) * s) * inner)}) rotate(${-sway.r * (0.6 + 0.4 * m)}deg) translate(${sway.x * m}px, ${sway.y * m}px)`};
  };
  const flare = env(f, [t.b, t.ping, t.scan], 0.16);
  // thrown by the lantern in her left hand: the shadow falls to the other side, and jumps out with the first flash
  const thrown = rolling ? 0 : prog(f, t.b + 6, 10, Ease.expoOut) * (1 - gone);
  const onHero: React.CSSProperties = {transform: `translate(${-(camera.x + d.x)}px, ${-(camera.y + d.y)}px) rotate(${camera.rot + d.r}deg) scale(${camera.zoom * fall})`};
  const p = (n: number) => prog(f, t.steps[n] - 1, 9, Ease.expoOut) * (1 - gone);
  const notes = scanning ? (
    <>
      <HeightLine scan={by + camera.y} foot={toHero([460, H - GAUGE.bottom - GAUGE.height])[1]} p={1 - gone} />
      <Callout at={on(0.645, 0.265)} to={on(1.0, 0.205)} p={p(0)} title="VISOR ⌀ 420" lines={['1 086 bar RATED', 'n = 1.49 / ACRYLIC']} />
      <Callout at={on(0.435, 0.405)} to={on(-0.235, 0.385)} p={p(1)} title="HARD SHELL" lines={['ADS-07 / 1 atm INSIDE', '∮ p dA']} />
      <Callout at={on(0.935, 0.66)} to={on(1.14, 0.585)} p={p(2)} title="LAMP 05" lines={['f = 12 kHz', '−··· · ·− −·−· −−− −·']} />
      <Callout at={on(0.545, 0.84)} to={on(0.98, 0.7)} p={p(3)} title="BALLAST 2 × 18 kg" lines={['SINK 42 m / min', 'ΔP = ρg Δh']} />
    </>
  ) : null;

  return (
    <AbsoluteFill style={{background: P.ink, overflow: 'hidden'}}>
      {/* ---- the painting ---- */}
      <SandwichStage
        {...stage}
        rim={null}
        separation={null}
        back={
          <AbsoluteFill style={dive(0.26)}>
            <Trench camX={camera.x} camY={camera.y} />
            <Shafts f={f} />
          </AbsoluteFill>
        }
        midBehind={
          <AbsoluteFill style={dive(MID)}>
            {/* the ring drops its text on the bar, when the letters turn to outlines: nothing to read through them */}
            {halo(P.primary, f < t.scan ? theme.symbols.join('   ·   ') : ' ')}
            {cut < 100 ? (
              <AbsoluteFill style={{clipPath: `inset(${cut}% -20% -20% -20%)`}}>
                {word('solid')}
                {thrown > 0.01 ? (
                  <AbsoluteFill style={{transform: `translateX(${carry}px)`}}>
                    <svg width={0} height={0} style={{position: 'absolute'}}>
                      <defs>
                        <clipPath id={letterClip} clipPathUnits="userSpaceOnUse">
                          <Letters f={f} start={t.b - 9} fill="#000" />
                        </clipPath>
                      </defs>
                    </svg>
                    <AbsoluteFill style={{clipPath: `url(#${letterClip})`}}>
                      <AbsoluteFill style={unstage(MID, 1 + (fall - 1) * (0.55 + 0.45 * MID), carry)}>
                        <LitHero hero="a" view={{...art, x: art.x - (58 * thrown) / W / art.zoom, y: art.y + (34 * thrown) / H / art.zoom}} flat={mix(P.ink, P.primary, 0.62)} sway={8} />
                      </AbsoluteFill>
                    </AbsoluteFill>
                  </AbsoluteFill>
                ) : null}
              </AbsoluteFill>
            ) : null}
            {cut > 0 ? (
              <AbsoluteFill style={{clipPath: `inset(-20% -20% ${100 - cut}% -20%)`}}>
                {/* smoked glass: the word keeps its body while the trench shows through */}
                <AbsoluteFill style={{opacity: 0.52}}>{word('solid', mix(P.ink, P.primary, 0.14))}</AbsoluteFill>
                {word('outline')}
              </AbsoluteFill>
            ) : null}
            {/* the letters sink into the dark as printed dots */}
            <DotFade color={P.ink} to="bottom" from={60} until={112} cell={9} fill={42} style={{left: -300, right: -300, width: W + 600, bottom: -200, height: H + 200}} />
          </AbsoluteFill>
        }
        hero={
          <AbsoluteFill style={unstage(1, 1)}>
            <LitHero
              hero="a"
              view={art}
              lamp={1.1 + 0.6 * flare}
              reach={0.17 + 0.05 * flare}
              lampZ={0.1}
              keyFrom={[0.62, -0.78]}
              keyAmt={0.95}
              shade={0.72}
              deep={0.42}
              grade={0.62}
              sway={8}
              swing={[0.01 * Math.sin(f / 25 + 0.6), 0.005 * Math.cos(f / 31)]}
              cell={6.5}
            />
          </AbsoluteFill>
        }
        front={
          <AbsoluteFill style={dive(1)}>
            <SonarPings frame={f} at={[t.b, t.ping]} cx={LANTERN[0]} cy={LANTERN[1]} reach={1100} life={40} echoes={2} />
            {/* snow and symbols in fog only: they light up over the dark water and vanish on the letters */}
            <AbsoluteFill style={{transform: `translateX(${-camera.x * 0.9}px)`}}>
              <Bokeh count={26} colors={[P.base]} seed={29} blur={9} size={[6, 58]} speed={1.6} opacity={0.42} />
              {/* only far-out-of-focus glyphs, and only at the two edges: nothing drifts over her body */}
              <Rise travel={depth * 0.8} speed={Math.max(0.12, speedAt(f, t))} seed={47} size={34} focus={0.9} aperture={4.6} color={P.base} opacity={0.4} lanes={EDGE_LANES} />
            </AbsoluteFill>
          </AbsoluteFill>
        }
      />

      {/* ---- the drawing, inside the band ---- */}
      {scanning ? (
        <AbsoluteFill style={{clipPath: poly}}>
          <SandwichStage
            {...stage}
            rim={null}
            separation={null}
            back={
              <AbsoluteFill style={dive(0.26)}>
                <Trench camX={camera.x} camY={camera.y} print />
              </AbsoluteFill>
            }
            midBehind={
              <AbsoluteFill style={dive(MID)}>
                {halo(P.base, ' ')}
                {word('outline')}
              </AbsoluteFill>
            }
            hero={
              <AbsoluteFill style={unstage(1, 1)}>
                <ShaderLayer source={HERO} style="blueprint" fit="contain" scale={8} view={art} />
              </AbsoluteFill>
            }
            front={
              <AbsoluteFill style={dive(1)}>
                <svg width={W} height={H} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
                  <g stroke={P.base} fill="none" strokeWidth={2}>
                    <circle cx={VISOR[0]} cy={VISOR[1] - 8} r={HH * 0.066} strokeDasharray="10 8" />
                    <line x1={VISOR[0] - 900} y1={VISOR[1] - 8} x2={VISOR[0] + 900} y2={VISOR[1] - 8} strokeWidth={1} strokeDasharray="26 8 4 8" />
                    <line x1={W * BOX.x} y1={-200} x2={W * BOX.x} y2={H + 200} strokeWidth={1} strokeDasharray="26 8 4 8" />
                    <circle cx={LANTERN[0]} cy={LANTERN[1]} r={HH * 0.06} strokeDasharray="10 8" />
                  </g>
                </svg>
              </AbsoluteFill>
            }
          />
        </AbsoluteFill>
      ) : null}
      {scanning ? (
        <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
          {[-1, 1].map((s) => (
            <line key={s} x1={0} y1={by + s * halfPx - tilt} x2={W} y2={by + s * halfPx + tilt} stroke={P.base} strokeWidth={s > 0 ? 5 : 2} />
          ))}
          {Array.from({length: 49}).map((_, i) => {
            const x = i * 40;
            const y = by + halfPx - tilt + (2 * tilt * x) / W;
            return <line key={i} x1={x} y1={y} x2={x} y2={y - (i % 5 ? 10 : 22)} stroke={P.base} strokeWidth={i % 5 ? 1.2 : 2.4} />;
          })}
        </svg>
      ) : null}
      <AbsoluteFill style={onHero}>{notes}</AbsoluteFill>

      {/* ---- screen furniture: one plane close to the lens. When the dive starts it flies past, it never fades ---- */}
      {gone < 1 ? (
        <AbsoluteFill style={{transform: `scale(${1 + 0.6 * gone})`}}>
          {/* chart margin above the neat-line: the graticule labels stand on ink */}
          <div style={{position: 'absolute', left: 0, top: 0, width: W, height: 25, background: rgba(P.ink, 0.94)}} />
          <NeatLine frame={f} start={-40} shift={camera.x * 1.2 + depth * 0.05} />
          {/* ink plates under the header lines: halo, pings and letters pass behind them */}
          {[[64, 64, 424, 56], [1562, 64, 296, 34], [1434, 970, 278, 30]].map(([x, y, w, h]) => (
            <div key={x} style={{position: 'absolute', left: x, top: y, width: w, height: h, background: rgba(P.ink, 0.9)}} />
          ))}
          <TacticalHUD color={rgba(P.base, 0.9)} accent={P.base} start={-30} margin={58} title="THE SOUNDER 测深者" labels={theme.lexicon} rulerShift={camera.x * 1.6} dense={false} />
          <div style={{position: 'absolute', left: 150, top: 98}}>
            <KineticLine text="TRENCH WALL EAST" start={t.b + 2} each={0.6} size={14} font={theme.fonts.mono} weight={500} color={P.base} tracking={0.36} />
          </div>
          <DepthGauge value={depth} bar={barAt(depth)} left={GAUGE.left} bottom={GAUGE.bottom} />
        </AbsoluteFill>
      ) : null}
      {scanning && by + tilt > 150 ? (
        // rides the right-hand end of the band, clear of the header, the HUD line and every call-out
        <div style={{position: 'absolute', right: 0, top: by + tilt - 15, background: P.accent, color: P.ink, fontFamily: theme.fonts.mono, fontWeight: 600, fontSize: 16, lineHeight: '30px', letterSpacing: '0.16em', padding: '0 56px 0 16px', whiteSpace: 'pre', transform: `rotate(${(TILT * 180) / Math.PI}deg)`, transformOrigin: '100% 50%'}}>{`SCAN ${String(Math.round(clamp01(band) * 100)).padStart(3, '0')}`}</div>
      ) : null}
    </AbsoluteFill>
  );
};
