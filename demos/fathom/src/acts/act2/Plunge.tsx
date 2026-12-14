// FATHOM · ACT 2 · 2A "the plunge" (f240-330), clip_descent.
//   beat 0  impact: two printed frames (negative, positive), then the widescreen fall between dressed bars
//   beat 1  lens jump onto the helmet, seen through a sonar lens (line-art print)
//   beat 2  fastest fall: the frame re-composes into one water column on chart paper, 下 / 潜
//   beat 3  positive -> negative, the column jumps to the face
//   bar     the column multiplies: five strips, five prints, five moments of the same fall
//   beat 5  the strips change width and print
import React from 'react';
import {AbsoluteFill, Freeze} from 'remotion';
import {
  Ease,
  GroundPlate,
  KineticLine,
  Letterbox,
  ShaderLayer,
  TacticalHUD,
  prog,
  rgba,
  speedRamp,
  useBeat,
  useTheme,
  vid,
} from '@arsenal';
import type {ShaderLayerProps} from '@arsenal';
import {DepthTape, Isobaths, IsobathSystem, NeatLine, SonarPings} from '../act1/Chart';
import {BarFurniture, DepthFigure, Mono, SoundingColumn, TrackTag, barHeight} from './Furniture';
import {DotFade, Giant, Lane, Negative, Rise, Streaks} from './Field';
import {DESCENT_LAST, H, Pt, View, W, aim, helmetAt, helmetGlide, lanternAt, lanternGlide, project} from './track';
import {T2, barAt, env, fallSrc, metres, speedAt} from './clock';

const DESCENT = vid('clip_descent.mp4');

/** The descent clip at one source frame, through any print style. <Freeze> keeps every layer on the same picture. */
export const Clip: React.FC<Omit<ShaderLayerProps, 'source'> & {src: number}> = ({src, ...p}) => (
  <Freeze frame={Math.max(0, Math.min(DESCENT_LAST, Math.round(src)))}>
    <ShaderLayer source={DESCENT} {...p} />
  </Freeze>
);

type Shot = {f: number; t: T2; depth: number};

// ---------------------------------------------------------------------------------------------
// beat 0 · two printed frames
// ---------------------------------------------------------------------------------------------
const ImpactPrint: React.FC<{neg: boolean; depth: number}> = ({neg, depth}) => {
  const theme = useTheme();
  const P = theme.palette;
  // same registration on both frames: the sheet flips, the second one hits 4 % larger
  const v = aim(helmetAt(0).p, neg ? [1352, 592] : [1368, 600], neg ? 1.5 : 1.56, {rot: -0.05});
  const [lx, ly] = project(lanternAt(0), v);
  const fg = neg ? P.ink : P.base;
  return (
    <AbsoluteFill style={{background: neg ? P.base : P.ink}}>
      <Clip src={0} style="stencil" view={v} palette={neg ? {ink: P.base, base: P.ink} : undefined} />
      <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
        {[104, 190, 310, 470, 700, 980].map((r, i) => (
          <circle key={r} cx={lx} cy={ly} r={r * (neg ? 1 : 1.16)} fill="none" stroke={fg} strokeWidth={i % 2 ? 2 : 7 - i} strokeDasharray={i === 3 ? '3 12' : undefined} />
        ))}
      </svg>
      <div style={{position: 'absolute', left: 60, top: 498, fontFamily: theme.fonts.display, fontSize: 600, lineHeight: 0.86, whiteSpace: 'nowrap', color: neg ? fg : 'transparent', WebkitTextStroke: neg ? undefined : `7px ${fg}`, transform: neg ? undefined : 'scale(1.04)', transformOrigin: '0 100%'}}>{metres(depth)}</div>
      <Mono style={{left: 78, top: 70, color: fg}} size={15}>{'02 — DESCENT'}</Mono>
      <Mono style={{left: 78, top: 432, color: fg}} size={15}>{`m   P = ρgh   ${barAt(depth).toFixed(0)} bar`}</Mono>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// beats 0-1 · widescreen fall
// ---------------------------------------------------------------------------------------------
/** The sounding line: hairline from the surface to the lantern, its marks running up as she sinks. */
const LeadLine: React.FC<{x: number; y: number; depth: number}> = ({x, y, depth}) => {
  const theme = useTheme();
  const c = theme.palette.base;
  const gap = 46;
  const off = (depth * 0.9) % gap;
  const marks: React.ReactNode[] = [];
  for (let k = 0; k < 30; k++) {
    const yy = y - 64 - k * gap - off + gap;
    if (yy > y - 60 || yy < 0) continue;
    const long = (Math.floor((depth * 0.9) / gap) + k) % 5 === 0;
    marks.push(<line key={k} x1={x - (long ? 16 : 6)} y1={yy} x2={x + (long ? 16 : 6)} y2={yy} stroke={c} strokeWidth={long ? 2 : 1} strokeOpacity={0.85} />);
  }
  return (
    <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
      <line x1={x} y1={0} x2={x} y2={y - 62} stroke={c} strokeWidth={1.4} strokeOpacity={0.8} />
      {marks}
    </svg>
  );
};

const Widescreen: React.FC<Shot> = ({f, t, depth}) => {
  const theme = useTheme();
  const P = theme.palette;
  const beat = useBeat();
  const src = Math.round(fallSrc(f, t));
  const second = f >= t.jump;
  const hel = helmetAt(src);
  const lan = lanternAt(src);
  const u = second ? speedRamp((f - t.jump) / (t.column - t.jump), {hit: 0.5, drift: 0.4}) : speedRamp(f / t.jump, {hit: 0.7, drift: 0.3});
  const zoom = second ? 2.05 - 0.2 * u : 1.6 - 0.36 * u;
  const rot = second ? -0.1 + 0.055 * u : 0.035 - 0.035 * u;
  const T: Pt = second ? [720, 430 + 130 * u] : [840, 430 + 170 * u];
  const v = aim(helmetGlide(fallSrc(f, t)), T, zoom, {rot});
  const [hx, hy] = project(hel.p, v);
  const [lx, ly] = project(lan, v);
  const lensR = Math.max(4, hel.r * zoom * 1.34 * prog(f, t.jump - 1, 9, Ease.expoOut));
  // the bars come in too far and open to their place, so the read-outs printed on them are never cut by an edge
  const open = 1 + 0.3 * (1 - prog(f, 1, 11, Ease.expoOut));
  const bars = barHeight(open, beat.pulse, 9);
  const sp = speedAt(f, t);
  const shift = depth * 0.5;
  // Sharp glyphs keep to open water: between the lead line and the soundings, above and below the lantern tag, and in
  // the first crop the empty top left. Only the far-out-of-focus ones cross the instruments.
  const water: [number, number][] = [[148, ly - 190], [ly + 140, 930]];
  const lanes: Lane[] = [
    {x: 1418, z: 0.82, gap: 150, kind: 'mix', windows: water},
    {x: 1566, z: 1.08, gap: 196, kind: 'sounding', windows: water},
    ...(second ? [] : [{x: 290, z: 0.95, gap: 128, kind: 'mix', windows: [[148, 400]]} as Lane]),
    {x: 1790, z: 4.4, gap: 620, kind: 'sounding'},
    {x: 52, z: 5.2, gap: 760, kind: 'sounding'},
    {x: 1060, z: 3.9, gap: 900, kind: 'sounding'},
  ];
  return (
    <AbsoluteFill style={{background: P.ink}}>
      <Clip src={src} style="none" view={v} radial={0.5 * env(f, [1], 0.6)} center={[hx / W, hy / H - 0.1]} chroma={second ? 8 * env(f, [t.jump], 0.5) : 0} />
      <Streaks travel={depth} speed={sp} count={60} color={P.base} opacity={0.5} />
      <DepthFigure value={depth} size={second ? 520 : 484} unit={false} outline style={{left: 64, top: second ? 556 : 566}} />
      <LeadLine x={lx} y={ly} depth={depth} />
      {/* the figure passes BEHIND her: the visor is laid over it again, first as painted, then as the sonar draws it */}
      <Clip src={src} style="none" view={v} outside={false} lens={{shape: 'ellipse', cx: hx / W, cy: hy / H, rx: (hel.r * zoom * 1.05) / W, ry: (hel.r * zoom * 1.05) / H}} />
      {second ? <Clip src={src} style="lineart" view={v} outside={false} lens={{shape: 'ellipse', cx: hx / W, cy: hy / H, rx: lensR / W, ry: lensR / H, ring: 5}} /> : null}
      <SonarPings frame={f} at={[0]} cx={lx} cy={ly} reach={1500} life={34} />
      <TrackTag x={lx} y={ly + 4} size={second ? 190 : 136} p={prog(f, second ? t.jump - 2 : 3, 10, Ease.expoOut)} label="LAMP 05" sub="f = 12 kHz" spin={depth * 0.2} />
      {second ? (
        <div style={{position: 'absolute', left: hx + lensR * 0.86, top: hy - lensR * 1.06, opacity: prog(f, t.jump + 1, 7, Ease.expoOut)}}>
          <Mono size={14} style={{background: P.ink, padding: '5px 12px 4px', lineHeight: 1.3}}>
            {'SONAR LENS / THE SOUNDER'}
          </Mono>
        </div>
      ) : null}
      <SoundingColumn depth={depth} x={1752} top={170} bottom={910} step={100} pxPerM={0.62} open={prog(f, 2, 12, Ease.expoOut)} />
      <Rise travel={depth} speed={sp * 1.4} seed={21} size={30} focus={1.1} aperture={4.2} color={P.base} opacity={0.78} lanes={lanes} />

      {/* the two bars: chart margins, not black */}
      <Letterbox open={open} color={P.ink} beatBreath={9} />
      <BarFurniture
        h={bars}
        shift={shift}
        top={
          <>
            <div style={{position: 'absolute', left: 150, top: 98}}>
              <KineticLine text="WATER COLUMN — FREE DESCENT — 测深者" start={1} each={0.5} size={14} font={theme.fonts.mono} weight={500} color={P.base} tracking={0.36} />
            </div>
            <Mono style={{right: 150, top: 98, textAlign: 'right'}} size={12}>{`P = ρgh  ${barAt(depth).toFixed(1).padStart(6, '0')} bar`}</Mono>
          </>
        }
        bottom={<Mono style={{left: 150, top: 973}} size={12}>{'Δt = 2d / c     c = 1449.2 + 4.6T     TL = 20 log r     −··· · ·− −·−· −−− −·'}</Mono>}
      />
      {/* ink tabs under the latitude labels: her glove passes behind them */}
      {[260, 590, 920].map((y) => (
        <div key={y} style={{position: 'absolute', left: 0, top: y - 72, width: 22, height: 82, background: rgba(P.ink, 0.9)}} />
      ))}
      <NeatLine frame={f} start={-30} shift={shift} />
      <TacticalHUD color={rgba(P.base, 0.9)} accent={P.base} start={-30} margin={58} title="DESCENT 002" labels={theme.lexicon} rulerShift={shift * 1.4} dense={false} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// beats 2-3 · one water column on chart paper (and its negative)
// ---------------------------------------------------------------------------------------------
// strip geometry shared by the column, the five strips and the roll into 2B
const WIDTHS_A = [286, 384, 536, 236, 430];
const WIDTHS_B = [120, 820, 150, 96, 686];
export const GUTTER = 12;
export type Range = [number, number];
/** Strip ranges in px: `p` re-flows A -> B, `g` = gutter in px. */
export const stripRanges = (p: number, g = GUTTER): Range[] => {
  const k = (W - 4 * g) / 1872;
  let x = 0;
  return WIDTHS_A.map((a, i) => {
    const w = (a + (WIDTHS_B[i] - a) * p) * k;
    const r: Range = [x, x + w];
    x += w + g;
    return r;
  });
};
const COL = stripRanges(0)[2]; // the column IS strip 3

const PAPER_SYSTEMS: IsobathSystem[] = [
  {cx: 1640, cy: 250, r0: 30, step: 42, levels: 10, seed: 23, sx: 1.35, sy: 0.8},
  {cx: 250, cy: 930, r0: 40, step: 46, levels: 8, seed: 5, sx: 1.3, sy: 0.75},
];

const PAPER_LANES: Lane[] = [
  {x: 100, z: 0.9, gap: 118, kind: 'mix', windows: [[116, 764]]},
  {x: 470, z: 1, gap: 104, kind: 'sounding', windows: [[556, 776]]},
];
const COLUMN_LANES: Lane[] = [
  {x: COL[0] + 44, z: 3.8, gap: 760, kind: 'sounding'},
  {x: COL[1] - 30, z: 4.7, gap: 900, kind: 'sounding'},
];

const Column: React.FC<Shot> = ({f, t, depth}) => {
  const theme = useTheme();
  const P = theme.palette;
  const neg = f >= t.flip; // printed negative from beat 3
  const ground = neg ? P.ink : P.base;
  const fg = neg ? P.base : P.ink;
  const k = env(f, [neg ? t.flip : t.column], 0.5);
  const inn = (d: number) => prog(f, t.column - 2 + d, 10, Ease.expoOut);
  const creep = speedRamp((f - t.column) / (t.frag - t.column), {hit: 0.2, drift: 0.5});
  const sp = speedAt(f, t);
  const cx = (COL[0] + COL[1]) / 2;
  const open = inn(0);
  const x0 = cx - ((COL[1] - COL[0]) / 2) * open;
  const x1 = cx + ((COL[1] - COL[0]) / 2) * open;
  const span: [number, number] = [COL[0] / W, COL[1] / W];
  // beat 2: whole figure, whipping down; beat 3: the face, half a second earlier in the fall
  const src = neg ? 9 + 10 * speedRamp((f - t.flip) / 15, {hit: 0.4, drift: 0.5}) : Math.round(fallSrc(f, t));
  const hel = helmetGlide(neg ? src : fallSrc(f, t));
  const v: View = neg ? aim(hel, [cx, 560 + 26 * creep], 2.75 - 0.1 * creep, {span}) : aim(hel, [cx + 6, 720 - 420 * k], 1.34 + 0.14 * k, {span});
  const band = 96; // teal band riding the column
  return (
    <AbsoluteFill style={{background: ground, overflow: 'hidden'}}>
      <Negative on={!neg}>
        <GroundPlate color={ground} ink={fg} mode="grid" cell={60} vignette={0} shift={[0, -depth * 0.4]} />
        <Isobaths systems={PAPER_SYSTEMS} opacity={0.4} style={{transform: `translateY(${-30 * creep}px)`}} />
        <Streaks travel={depth} speed={sp} count={46} seed={3} color={fg} opacity={0.5} len={760} />
        <Rise travel={depth * 0.7} seed={52} size={20} focus={1} aperture={0} color={fg} opacity={0.8} lanes={PAPER_LANES} />

        {/* the printed frame of the sheet lies under everything: glyphs and column cover it, so no label is half hidden */}
        <NeatLine frame={f} start={-40} shift={-40 - 20 * creep} />

        {/* 下潜 "dive": one glyph each side of the column; 下 bleeds off to the left, 潜 to the right, never under the teal band */}
        <Giant x={246 - (neg ? 10 : 0)} y={300 + 24 * creep - 1100 * (1 - inn(0))} size={812} color={fg} font={theme.fonts.cjkSerif} weight={900} transform={`scale(${1 + 0.03 * k})`}>
          下
        </Giant>
        <Giant x={1682 - (neg ? 10 : 0)} y={738 - 30 * creep - (neg ? 14 : 0) + 1100 * (1 - inn(1))} size={648} color={fg} font={theme.fonts.cjkSerif} weight={900} transform={`scale(${1 + 0.05 * k})`}>
          潜
        </Giant>
        <DotFade color={ground} to="top" from={72} until={118} cell={9} fill={40} />

        {/* the column: the only window onto the water */}
        <AbsoluteFill style={{clipPath: `polygon(${x0}px 0, ${x1}px 0, ${x1}px ${H}px, ${x0}px ${H}px)`, background: P.ink}}>
          <Clip src={src} style={neg ? 'lineart' : 'none'} view={v} palette={{ink: P.ink, base: P.base}} chroma={6 * k} />
          <Streaks travel={depth * 1.3} speed={sp} count={34} seed={17} color={neg ? P.ink : P.base} opacity={0.75} x={[span[0], span[1]]} len={900} />
          {/* out-of-focus symbols only where there is water to hang in; on the paper they would read as dirt */}
          {neg ? null : <Rise travel={depth * 1.1} speed={sp * 1.6} seed={33} size={36} focus={1.4} aperture={3.4} color={P.base} opacity={0.6} lanes={COLUMN_LANES} />}
        </AbsoluteFill>
        {/* teal band with the running line */}
        <div style={{position: 'absolute', left: x1, top: 0, width: band * inn(1), height: H, background: neg ? P.base : P.primary, overflow: 'hidden', transform: `translateY(${(1 - inn(1)) * -H}px)`}}>
          <div style={{position: 'absolute', left: band / 2, top: H / 2 - ((depth * 1.1) % 1180), transform: 'translate(-50%, 0)', writingMode: 'vertical-rl', fontFamily: theme.fonts.display, fontSize: 62, letterSpacing: '0.05em', color: neg ? P.ink : P.base, whiteSpace: 'nowrap', height: 4000}}>
            {'DESCENT — FREE FALL — DESCENT — FREE FALL — DESCENT — FREE FALL — DESCENT — FREE FALL — '}
          </div>
        </div>
        <DepthTape value={depth} x={x0} side={-1} top={112} bottom={H - 112} pxPerM={2.4} color={neg ? P.base : P.ink} mark="transparent" open={open} />
        <svg width={W} height={H} style={{position: 'absolute', inset: 0, opacity: open}}>
          <polygon points={`${x0 + 6},${H / 2} ${x0 + 24},${H / 2 - 10} ${x0 + 24},${H / 2 + 10}`} fill={P.accent} />
          <line x1={x0 + 4} y1={H / 2} x2={x0 - 28} y2={H / 2} stroke={P.accent} strokeWidth={3} />
        </svg>

        {/* sheet furniture: a figure bottom left, a title block top right */}
        <DepthFigure value={depth} size={252} unit={false} color={fg} style={{left: 62, top: 826}} />
        <Mono style={{left: 62, top: 780, color: fg, background: ground, padding: '1px 12px 0 8px'}} size={15}>{'DEPTH / m'}</Mono>
        <div style={{position: 'absolute', left: 1372, top: 76, padding: '16px 20px 12px', background: ground, opacity: inn(3), transform: `translateX(${(1 - inn(3)) * 60}px)`}}>
          <div style={{fontFamily: theme.fonts.display, fontSize: 92, lineHeight: 0.95, color: fg}}>DESCENT</div>
          <div style={{width: 430, height: 3, background: fg, margin: '12px 0 10px'}} />
          <div style={{fontFamily: theme.fonts.mono, fontSize: 13, letterSpacing: '0.2em', lineHeight: 1.65, color: fg, whiteSpace: 'pre'}}>{`SHEET № 07 / WATER COLUMN\nP = ρgh   ${barAt(depth).toFixed(1).padStart(6, '0')} bar\nφ 11°21′N  λ 142°12′E`}</div>
        </div>
      </Negative>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// bar · five strips of the same fall
// ---------------------------------------------------------------------------------------------
const StripTag: React.FC<{x: number; w: number; top: boolean; a: string; b: string; neg?: boolean}> = ({x, w, top, a, b, neg = false}) => {
  const theme = useTheme();
  const P = theme.palette;
  if (w < 130) return null;
  return (
    <div style={{position: 'absolute', left: x, [top ? 'top' : 'bottom']: 64, background: neg ? P.base : P.ink, color: neg ? P.ink : P.base, padding: '9px 18px 9px 16px', whiteSpace: 'nowrap'}}>
      <div style={{fontFamily: theme.fonts.display, fontSize: 40, lineHeight: 1.05}}>{a}</div>
      <div style={{fontFamily: theme.fonts.mono, fontSize: 12, letterSpacing: '0.18em', marginTop: 3}}>{b}</div>
    </div>
  );
};

/** Pictures of the five strips at a local frame. Each strip keeps its subject on its own axis while widths change. */
export const StripArt: React.FC<Shot & {i: number; r: Range}> = ({f, t, depth, i, r}) => {
  const theme = useTheme();
  const P = theme.palette;
  const two = f >= t.reflow;
  const t0 = two ? t.reflow : t.frag;
  const u = speedRamp((f - t0 + 4) / 19, {hit: 0.4, drift: 0.5});
  const k = env(f, [t0], 0.5);
  const c = (r[0] + r[1]) / 2;
  const span: [number, number] = [Math.max(0, r[0] / W), Math.min(1, r[1] / W)];
  const w = r[1] - r[0];
  const z = (a: number) => a * (1 + 0.12 * k + 0.04 * u);
  const negPal = {ink: P.base, base: P.ink};
  const ch = 6 * k;
  const clip = (src: number, style: ShaderLayerProps['style'], S: Pt, T: Pt, zoom: number, palette?: ShaderLayerProps['palette']) => <Clip src={src} style={style} view={aim(S, T, z(zoom), {span})} palette={palette} chroma={style === 'none' ? ch : 0} />;
  const S = helmetGlide;
  const tag = (a: number) => ({a: `−${metres(depth - a)}`, b: 'm / t₀'});
  if (i === 3) {
    // type strip: the racing figure, turned on its side
    const col = two ? P.ink : P.primary;
    return (
      <AbsoluteFill>
        <div style={{position: 'absolute', left: r[0], width: w, top: -20, height: H + 40, background: col, overflow: 'hidden'}}>
          <div style={{position: 'absolute', left: w / 2, top: H / 2 + 20, transform: `translate(-50%, -50%) rotate(-90deg) translateX(${(depth * 0.35) % 60}px)`}}>
            <DepthFigure value={depth} size={w * 1.06} unit={false} color={P.base} style={{position: 'relative'}} />
          </div>
        </div>
      </AbsoluteFill>
    );
  }
  if (!two) {
    if (i === 0) {
      const s = 3 + 9 * u;
      return (
        <>
          {clip(s, 'blueprint', lanternGlide(s), [c, 590], 2.5)}
          <StripTag x={r[0]} w={w} top {...tag(1480)} />
        </>
      );
    }
    if (i === 1) {
      const s = 12 + 13 * u;
      return (
        <>
          {clip(s, 'stencil', [1046, 560], [c, 470], 1.34)}
          <StripTag x={r[0]} w={w} top={false} neg {...tag(910)} />
        </>
      );
    }
    if (i === 2) {
      const s = 21 + 12 * u;
      return (
        <>
          {clip(s, 'none', S(s), [c, 706], 1.3)}
          <StripTag x={r[0]} w={w} top {...tag(0)} />
        </>
      );
    }
    const s = 2 + 11 * u;
    return (
      <>
        {clip(s, 'lineart', S(s), [c, 560], 2.75)}
        <StripTag x={r[0]} w={w} top={false} {...tag(1730)} />
      </>
    );
  }
  if (i === 0) return clip(10 + 10 * u, 'lineart', lanternGlide(10 + 10 * u), [c, 660], 2.4);
  if (i === 1) {
    const s = 12 + 11 * u;
    return (
      <>
        {clip(s, 'stencil', [1150, 720], [c, 600], 1.95, negPal)}
        <StripTag x={r[0]} w={w} top={false} {...tag(1120)} />
      </>
    );
  }
  if (i === 2) return clip(4 + 10 * u, 'blueprint', S(4 + 10 * u), [c, 420], 1.7);
  const s = 18 + 13 * u;
  return (
    <>
      {clip(s, 'none', [1040, 560], [c, 438], 1.42)}
      <StripTag x={r[0]} w={w} top {...tag(0)} />
    </>
  );
};

// entrance: the two neighbours first, then the outer strips; alternating from above / below
const ENTER = [2, 1, 0, 1.5, 3];
export const DIR = [1, -1, 1, 1, -1];

/** Positions of the strips: entrance at the bar, re-flow on beat 5, odometer roll centred on beat 6. */
export const stripState = (f: number, t: T2) => {
  const p = prog(f, t.reflow - 4, 10, Ease.expoInOut);
  const close = prog(f, t.b + 2, 9, Ease.quartInOut);
  return {
    ranges: stripRanges(p, GUTTER * (1 - close)),
    enter: ENTER.map((o, i) => (i === 2 ? 0 : (1 - prog(f, t.frag - 6 + o, 9, Ease.expoOut)) * DIR[i] * H)),
    roll: [1, 0, 3, 2, 1].map((o) => prog(f, t.b - 7 + o, 12, Ease.expoInOut)),
  };
};

const Strips: React.FC<Shot> = (s) => {
  const {f, t} = s;
  const theme = useTheme();
  const P = theme.palette;
  const st = stripState(f, t);
  return (
    <>
      {st.ranges.map((r, i) => {
        if (i === 2 && f < t.frag) return null; // the column itself plays this strip until the bar
        const y = st.enter[i] + st.roll[i] * DIR[i] * H;
        if (Math.abs(y) >= H) return null;
        return (
          <AbsoluteFill key={i} style={{clipPath: `polygon(${r[0]}px 0, ${r[1]}px 0, ${r[1]}px ${H}px, ${r[0]}px ${H}px)`}}>
            <AbsoluteFill style={{transform: `translateY(${y}px)`, background: P.ink}}>
              <StripArt {...s} i={i} r={r} />
            </AbsoluteFill>
          </AbsoluteFill>
        );
      })}
    </>
  );
};

/** Datum line across all strips: one depth, five moments. */
const Datum: React.FC<Shot> = ({f, t, depth}) => {
  const theme = useTheme();
  const P = theme.palette;
  const p = prog(f, t.frag - 1, 10, Ease.expoOut) * (1 - prog(f, t.b - 7, 6, Ease.expoIn));
  if (p <= 0) return null;
  // under every chin in both layouts; it sinks a little with her
  const y = 898 + 14 * speedRamp((f - t.frag) / 30, {hit: 0.2, drift: 0.5});
  return (
    <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
      <line x1={0} y1={y} x2={W * p} y2={y} stroke={P.base} strokeWidth={2.5} />
      {Array.from({length: 41}).map((_, i) => (i * 48 < W * p ? <line key={i} x1={i * 48} y1={y} x2={i * 48} y2={y + (i % 5 ? 8 : 18)} stroke={P.base} strokeWidth={i % 5 ? 1.2 : 2.5} /> : null))}
      <rect x={W * p - 116} y={y + 5} width={116} height={30} fill={P.accent} />
      <text x={W * p - 103} y={y + 26} fontFamily={theme.fonts.mono} fontSize={16} fontWeight={600} letterSpacing={2} fill={P.ink}>{`${metres(depth)} m`}</text>
    </svg>
  );
};

export const Plunge: React.FC<Shot> = (s) => {
  const {f, t, depth} = s;
  const theme = useTheme();
  const P = theme.palette;
  if (f < 2) return <ImpactPrint neg={f === 0} depth={depth} />;
  if (f < t.column) return <Widescreen {...s} />;
  return (
    <AbsoluteFill style={{background: P.base}}>
      {f < t.frag ? (
        <Column {...s} />
      ) : (
        <AbsoluteFill>
          <GroundPlate color={P.base} ink={P.ink} mode="grid" cell={60} vignette={0} shift={[0, -depth * 0.4]} />
        </AbsoluteFill>
      )}
      {f >= t.frag - 6 ? <Strips {...s} /> : null}
      {f >= t.frag ? <Datum {...s} /> : null}
    </AbsoluteFill>
  );
};
