// FATHOM · ACT 1 "SOUNDING" (f0-240). 100% code-native. Built by act-builder #1, redrawn by the director after review.
//   1A (bar 0-2)  the instrument wakes: one needle over a printed dial; on every beat the points double (4, 8, 16, 32)
//                 until a full compass rose stands on the chart. On the second ping (bar 1) hard cut to a skim along a blade.
//   1B (bar 2-4)  FATHOM lands as flat tiles in a pressure shaft, the sound wave drives the pillars up, the camera walks
//                 round them beat by beat; swap to 测深, then the dive down the shaft.
// Every event frame is read from the beat sheet (bars / beats); nothing is typed by eye.
import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {
  Ease,
  Grain,
  GroundPlate,
  ImpactFrames,
  KineticLine,
  PolygonTunnel,
  Shake,
  SpeedLines,
  Stage3D,
  StarDial,
  TacticalHUD,
  clamp01,
  compassOrders,
  lampPulse,
  lerp,
  microDrift,
  mix,
  prog,
  punch,
  rgba,
  speedRamp,
  tween,
  useBeat,
  useTheme,
} from '@arsenal';
import type {Cam3D} from '@arsenal';
import {DepthChart, DepthTape, IsobathSystem, NeatLine, SonarPings, TideTable, isoPoint} from './act1/Chart';
import {PingRing, ShaftMarks} from './act1/Shaft';
import {VoxelWord} from './act1/VoxelWord';

export const ACT1 = {from: 0, duration: 240};

const W = 1920;
const H = 1080;

// The instrument stands right of centre; chart, track, ping and canvas share this point.
const SCX = 0.64;
const SCY = 0.47;
const HUB: [number, number] = [SCX * W, SCY * H];

/** One sea floor round the instrument: the bank runs off three edges, so a single coast crosses the sheet and the left stays open. */
const FLOOR: IsobathSystem = {cx: 1500, cy: 520, r0: 860, step: 0, levels: 1, seed: 44, sx: 1.12, sy: 1, bend: 0.5};
/** Printed soundings [x, y, value], all on the bank: the field left of the coast stays empty, and none lies under a blade. */
const SOUNDINGS: [number, number, string][] = [[660, 180, '382'], [1800, 640, '52'], [1112, 930, '398']];
const COAST = isoPoint(FLOOR, 0, (184 * Math.PI) / 180); // station 02 stands on the line
const STATIONS: [number, number][] = [[330, 588], COAST, [752, 486]];

/** Depth in metres at a local frame: still until the second ping, creeps, then races in 1B. */
const depthAt = (f: number, f60: number, cut: number, end: number) =>
  f < f60 ? 0 : f < cut ? 38 * Ease.quartIn((f - f60) / (cut - f60)) : 38 + 1048 * Ease.quartIn(clamp01((f - cut) / (end - cut)));
const four = (n: number) => String(Math.floor(n)).padStart(4, '0');

const Mono: React.FC<{children: React.ReactNode; style?: React.CSSProperties; size?: number; o?: number}> = ({children, style, size = 12, o = 1}) => {
  const theme = useTheme();
  return <div style={{position: 'absolute', fontFamily: theme.fonts.mono, fontSize: size, letterSpacing: '0.2em', color: theme.palette.base, whiteSpace: 'pre', lineHeight: 1.6, opacity: o, ...style}}>{children}</div>;
};

/** Title-block plate: where a read-out has to stand on the drawing it gets a ruled box, like a label on a chart. */
const Plate: React.FC<{at: [number, number, number, number]; fill?: string}> = ({at: [x, y, w, h], fill}) => {
  const P = useTheme().palette;
  return <div style={{position: 'absolute', boxSizing: 'border-box', left: x, top: y, width: w, height: h, background: fill ?? P.ink, border: `1.5px solid ${rgba(P.base, 0.6)}`}} />;
};

/** Camera stations: [frame, ...values]. Each one is reached with a slam, then the view keeps creeping toward the next. */
const stations = (f: number, keys: number[][], hit = 13): number[] => {
  let k = 0;
  while (k < keys.length - 1 && f >= keys[k + 1][0]) k++;
  const a = keys[Math.max(0, k - 1)];
  const b = keys[k];
  const c = keys[Math.min(keys.length - 1, k + 1)];
  const u = k === 0 ? 1 : Ease.expoOut(clamp01((f - b[0]) / hit));
  const creep = k < keys.length - 1 ? 0.16 * Ease.quartOut(clamp01((f - b[0]) / (c[0] - b[0]))) : 0;
  return b.slice(1).map((v, i) => {
    const from = k === 0 ? v : a[i + 1] + 0.16 * (v - a[i + 1]); // where the creep had got to
    return lerp(from, v, u) + creep * (c[i + 1] - v);
  });
};

/** The depth read-out as architecture: opaque figures with a drawn edge, each rising out of its own slot. */
const Figures: React.FC<{text: string; x: number; y: number; h: number; f: number; start: number; fill: string; line: string; sw?: number; gap?: number; drift?: number}> = ({text, x, y, h, f, start, fill, line, sw = 5, gap = 0.47, drift = 0}) => {
  const theme = useTheme();
  const fs = h / 0.86; // cap height of the display face, so `h` is the height of the ink
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
      {[...text].map((c, i) => {
        const p = prog(f, start + i * 2, 18, Ease.expoOut);
        if (p <= 0.001) return null;
        return (
          <text key={i} x={x + (i + 0.5) * fs * (gap + drift)} y={y + h + (1 - p) * h * 1.1} textAnchor="middle" fontFamily={theme.fonts.display} fontSize={fs} fill={fill} stroke={line} strokeWidth={sw} strokeLinejoin="miter" paintOrder="stroke">
            {c}
          </text>
        );
      })}
    </svg>
  );
};

// ---------------------------------------------------------------------------------------------
// 1A · the compass. Two looks: the wide chart (bar 0), then a skim along a blade on the second ping (bar 1).
// ---------------------------------------------------------------------------------------------
const Compass: React.FC<{f: number; beats: number[]; bars: number[]; bearing: number; letters?: boolean; camera: Cam3D; style?: React.CSSProperties}> = ({f, beats, bars, bearing, letters = true, camera, style}) => {
  const theme = useTheme();
  const P = theme.palette;
  // the mechanism: the needle splits into the four cardinal points on frame 0, then every beat opens the next order
  const open = (b: number, dur: number, s: number) => Ease.backOut(clamp01((f - b) / dur), s);
  const orders = compassOrders({paper: P.base, primary: P.primary, ink: P.ink}, [open(beats[0], 13, 1.1), open(beats[1], 12, 1.5), open(beats[2], 12, 1.7), open(beats[3], 12, 1.9)], 2.6);
  // and the whole instrument clicks round against its dial
  const clicks = beats.reduce((n, b) => n + (f >= b ? Ease.backOut(clamp01((f - b) / 9)) : 0), 0);
  const creep = speedRamp(f / 120, {hit: 0.3, drift: 0.5});
  return (
    <Stage3D shadows lights={false} camera={camera} style={style}>
      <StarDial
        orders={orders}
        ink={P.ink}
        accent={P.accent}
        shade={mix(P.primary, P.ink, 0.1)}
        paper={P.base}
        dial={{r: 1.92, color: mix(P.primary, P.ink, 0.5), turn: -6 * clicks, scale: 0.9 + 0.1 * prog(f, -4, 18, Ease.backOut)}}
        hub={{r: 0.42, h: 0.62, color: mix(P.base, P.primary, 0.3)}}
        lamp={lampPulse(f, bars, 0.05, 0.35)}
        letters={letters ? ['N', 'E', 'S', 'W'] : undefined}
        letterSize={0.46}
        letterFont={theme.fonts.serif}
        numeralFont={theme.fonts.mono}
        spin={bearing + 4 * clicks + 4 * creep}
        keyLight={[-6 + 1.2 * creep, 5, 5.4]}
        line={0.02}
        seed={3}
      />
    </Stage3D>
  );
};

const Shot1A: React.FC<{f: number; bars: number[]; beats: number[]; depth: number}> = ({f, bars, beats, depth}) => {
  const theme = useTheme();
  const P = theme.palette;
  const len = bars[2] - bars[0];
  const push = speedRamp(f / len, {hit: 0.2, drift: 0.22});
  const d = microDrift(f, 7, 80, 4);
  const kick = punch(f, [bars[0]], 0.035, 0.22);
  const chartX = -18 * push + d.x * 0.6;
  const chartY = d.y * 0.6;
  const shoal = mix(P.ink, P.primary, 0.3);
  const shelf = mix(P.ink, P.primary, 0.1);
  const zoom = 1 + 0.03 * push;
  const stations = STATIONS.map(([x, y]) => [HUB[0] + (x - HUB[0]) * zoom + chartX, HUB[1] + (y - HUB[1]) * zoom + chartY]); // they ride on the chart
  return (
    <AbsoluteFill>
      {/* Z-back: one tinted sea floor, drifting */}
      <GroundPlate color={shelf} ink={P.base} mode="plain" vignette={0} />
      <AbsoluteFill style={{transform: `translate(${chartX}px, ${chartY}px) scale(${zoom})`, transformOrigin: `${SCX * 100}% ${SCY * 100}%`}}>
        <DepthChart
          frame={f}
          start={-34}
          dur={40}
          system={FLOOR}
          fills={[shoal]}
          labels={[[207, 0, '1050 m']]}
          sound={SOUNDINGS}
        />
      </AbsoluteFill>

      {/* Z-mid-behind: the depth figures, partly covered by the west point of the rose */}
      <Figures text={four(depth)} x={168} y={678} h={300} f={f} start={-12} fill={P.ink} line={mix(P.base, P.primary, 0.5)} sw={9} drift={0.012 * push} />

      {/* the survey track: from the tape's index mark over three stations to the instrument */}
      <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
        <path d={`M 160 540 L ${stations.map((p) => p.join(' ')).join(' L ')} L ${HUB[0]} ${HUB[1]}`} fill="none" stroke={P.base} strokeWidth={2.4} pathLength={1} strokeDasharray={`${prog(f, -6, 52, Ease.expoInOut)} 1`} />
        {stations.map(([x, y], i) => {
          const p = prog(f, beats[i] + 3, 12, Ease.backOut);
          return p <= 0 ? null : (
            <g key={i} transform={`translate(${x} ${y}) scale(${p})`}>
              <rect x={-9} y={-9} width={18} height={18} fill={P.ink} stroke={P.base} strokeWidth={2.6} transform="rotate(45)" />
              <text x={i === 1 ? -20 : 0} y={i === 1 ? -12 : -22} textAnchor={i === 1 ? 'end' : 'middle'} fontFamily={theme.fonts.mono} fontSize={13} fontWeight={600} letterSpacing={2} fill={P.base}>{`STN ${String(i + 1).padStart(2, '0')}`}</text>
            </g>
          );
        })}
      </svg>

      {/* the ping: one bold ring, the only lime in the shot besides the lamp */}
      <SonarPings frame={f} at={[bars[0]]} cx={HUB[0]} cy={HUB[1]} reach={1350} life={34} echoes={1} />

      {/* hero: the compass */}
      <Compass f={f} beats={beats} bars={bars} bearing={-70} camera={{position: [0.7 + d.x * 0.012, -4.5 + 0.5 * push, 9.8 - 0.6 * push], lookAt: [0, 0, 0.15], fov: 34, roll: -0.05 + d.r}} style={{transform: `translate(${(SCX - 0.5) * 100}%, ${(SCY - 0.5) * 100}%) scale(${kick})`}} />

      {/* Z-front: neat-line, tape, read-outs */}
      <NeatLine frame={f} start={-30} shift={-chartX * 3} />
      <DepthTape value={depth} x={96} open={prog(f, -8, 30, Ease.expoOut)} pxPerM={6} />
      {/* the table's plate unrolls with its rows: an empty plate would cut a box out of the sheet on frame 0 */}
      {f > 18 ? <Plate at={[1660, 206, 202, 216 * prog(f, 18, 26, Ease.quartOut)]} /> : null}
      <TideTable frame={f} start={20} x={1684} y={222} rows={8} />
      <TacticalHUD color={rgba(P.base, 0.9)} accent={P.primary} start={-30} margin={58} title="SOUNDING 001" labels={theme.lexicon} rulerShift={-chartX * 4} dense={false} />
      <KineticLine text="DEPTH SOUNDING SHEET" start={-8} each={1} size={13} font={theme.fonts.mono} weight={500} color={P.base} tracking={0.42} style={{position: 'absolute', left: 86, top: 100}} />
      <KineticLine text="SHEET 07 — 1 : 250 000" start={-2} each={1} size={13} font={theme.fonts.mono} weight={500} color={P.base} tracking={0.16} style={{position: 'absolute', left: 1120, top: 977}} />
      <Mono style={{right: 74, top: 116, textAlign: 'right'}}>
        {`DEPTH  ${depth.toFixed(1).padStart(6, '0')} m\nP = ρgh  ${(1.013 + depth * 0.1007).toFixed(2).padStart(6, '0')} bar\nf = 12 kHz   PING 01`}
      </Mono>
    </AbsoluteFill>
  );
};

/** The same instrument from a hand's breadth away: one engraved blade as a runway to the lamp. */
const Shot1AMacro: React.FC<{f: number; bars: number[]; beats: number[]; depth: number}> = ({f, bars, beats, depth}) => {
  const theme = useTheme();
  const P = theme.palette;
  const g = f - bars[1];
  const len = bars[2] - bars[1];
  const push = speedRamp(g / len, {hit: 0.24, drift: 0.34});
  const d = microDrift(f, 6, 80, 15);
  const ground = mix(P.ink, P.primary, 0.16);
  // the lens works its way up the south blade to the lamp, a new stop on every beat: [frame, position, look-at, roll]
  const at = beats.filter((b) => b >= bars[1] && b < bars[2]);
  const [px, py, pz, lx, ly, lz, roll] = stations(f, [
    [at[0], -0.5, -4.7, 2.15, 0.62, 0.1, 0.1, 0.16],
    [at[1], 0.15, -4.05, 1.7, 0.78, 0.16, 0.14, 0.11],
    [at[2], 1.3, -3.8, 1.95, 0.72, 0.2, 0.2, -0.05],
    [at[3], 0.75, -3, 1.4, 0.8, 0.5, 0.28, -0.12],
  ]);
  return (
    <AbsoluteFill>
      <GroundPlate color={ground} ink={P.base} mode="plain" vignette={0} />
      {/* Z-mid-behind: the figures the points cut into */}
      <Figures text={four(depth)} x={588 - 30 * push} y={112} h={500} f={f} start={bars[1] - 14} fill={P.ink} line={mix(P.base, P.primary, 0.3)} sw={11} drift={0.016 * push} />
      <Compass f={f} beats={beats} bars={bars} bearing={-38} letters={false} camera={{position: [px + d.x * 0.004, py, pz], lookAt: [lx, ly, lz], fov: 46, roll: roll + d.r}} style={{transform: `scale(${punch(f, [bars[1]], 0.05, 0.24)})`}} />
      {/* Z-front: the chart frame */}
      <NeatLine frame={f} start={-30} shift={push * 220} />
      <DepthTape value={depth} x={W - 96} side={-1} pxPerM={6} />
      <Plate at={[58, 58, 384, 46]} fill={ground} />
      <TacticalHUD color={rgba(P.base, 0.95)} accent={P.primary} start={-30} margin={58} title="SOUNDING 002" labels={theme.lexicon} rulerShift={push * 260} dense={false} />
      <div style={{position: 'absolute', left: 1450, top: 642}}>
        <KineticLine text="PING 02 — NO RETURN" start={bars[1]} each={1} size={15} font={theme.fonts.mono} weight={500} color={P.base} tracking={0.42} />
        <KineticLine text="ROSE 32 PT — VAR 1°05′W" start={bars[1] + 3} each={1} size={12} font={theme.fonts.mono} weight={400} color={rgba(P.base, 0.8)} tracking={0.3} style={{marginTop: 6}} />
      </div>
      <ImpactFrames at={[bars[1]]} mode="duotone" length={1} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 1B · the voxel title in the pressure shaft
// ---------------------------------------------------------------------------------------------
const Shot1B: React.FC<{f: number; t: {cut: number; formed: number; swap: number; dive: number; burst: number; end: number}; beats: number[]; depth: number}> = ({f, t, beats, depth}) => {
  const theme = useTheme();
  const P = theme.palette;
  const d = microDrift(f, 6, 70, 12);
  const swapped = f >= t.swap;
  const hit = punch(f, [t.swap], 0.07, 0.3);
  const fall = prog(f, t.dive, t.end - t.dive, Ease.quartIn);
  const dive = prog(f, t.burst, t.end - t.burst, Ease.quartIn);
  const travel = 2.6 * speedRamp((f - t.cut) / (t.dive - t.cut), {hit: 0.3, drift: 0.2}) + 26 * fall;
  const at = beats.filter((b) => b >= t.cut && b < t.end); // the eight beats of the shot

  // camera: a walk round the model, one station per beat, then down the axis
  const [yaw0, pitch0, r0, roll0] = swapped
    ? stations(f, [[at[4], 0.56, -0.2, 8, 0.05], [at[5], 0.3, 0.05, 10.2, 0.02], [at[6], -0.16, 0.2, 8.6, -0.02], [at[7], -0.42, 0.3, 7.4, -0.06]])
    : stations(f, [[at[0], -0.66, 0.38, 11.4, 0.07], [at[1], -0.5, 0.3, 10.4, 0.04], [at[2], -0.28, 0.16, 9.4, 0.01], [at[3], 0.2, 0.2, 9.9, -0.03]]);
  const yaw = yaw0 * (1 - dive) + d.x * 0.002;
  const pitch = pitch0 * (1 - dive) + d.y * 0.002;
  const R = lerp(r0, 2.2, dive);
  // seen from the side, the near end of the word grows: aim a little toward it so the word stays centred in the sheet
  const half = swapped ? 4.2 : 4.275;
  const bias = ((0.62 * half * half * Math.cos(yaw) * Math.sin(yaw) * R) / (R * R - Math.pow(half * Math.sin(yaw), 2))) * (1 - dive);
  const camera: Cam3D = {
    position: [R * Math.sin(yaw) * Math.cos(pitch), R * Math.sin(pitch), R * Math.cos(yaw) * Math.cos(pitch)],
    lookAt: [bias * Math.cos(yaw), 0, -0.35 * (1 - dive) - bias * Math.sin(yaw)],
    fov: 40 + 24 * dive,
    roll: roll0 + 0.5 * dive + d.r * 0.5,
  };

  // FATHOM lands as flat tiles; on beat 11 the sound wave drives the pillars up from the centre. 测深 stands from its first frame.
  const asmA = prog(f, t.cut - 3, t.formed - t.cut + 3, Ease.quartOut); // already gathering on the cut
  const asmB = tween(f, t.swap, 13, 0.42, 1, Ease.expoOut);
  const burst = 0.9 * prog(f, t.burst, t.end - t.burst, Ease.quartInOut);
  const WORD = swapped ? {cols: 120, size: 8.4, body: 12} : {cols: 150, size: 8.55, body: 15};
  const cell = WORD.size / WORD.cols;
  const raiseA = {r: 100 * prog(f, at[1], 30, Ease.quartOut), soft: 16};
  const raiseB = {r: 90 * prog(f, t.swap + 1, 18, Ease.quartOut), soft: 14};
  // depth tints, deep to shallow, then the isobath that runs through the word
  // (the thin strokes of FATHOM only carry light tints, or an A fills up)
  const tints = (k: number) => [mix(P.base, P.primary, 0.42 * k), mix(P.base, P.primary, 0.24 * k), mix(P.base, P.primary, 0.1 * k), P.base, P.base];
  const voxA = useMemo(() => [...tints(0.6), P.primary], [P]);
  const voxB = useMemo(() => [...tints(1), P.accent], [P]);
  const vox = {ink: P.ink, side: mix(P.primary, P.ink, 0.3), shade: mix(P.primary, P.ink, 0.1)};
  const shaft = [mix(P.primary, P.ink, 0.3), mix(P.primary, P.ink, 0.6), mix(P.primary, P.ink, 0.3), mix(P.base, P.primary, 0.6)];

  // sound moves the seabed: every beat a ring runs out over the floor of the shaft (the bar pings in lime) and crosses the
  // letters as a raised terrace, and the tide steps to a new level, so the isobath never holds still
  const rings = at
    .map((b) => ({b, bar: b === t.cut || b === t.swap}))
    .filter(({b, bar}) => f >= b && f < b + (bar ? 28 : 16))
    .map(({b, bar}) => {
      const u = (f - b + (bar ? 1 : 0)) / (bar ? 28 : 16);
      return {b, bar, r: 0.3 + (bar ? 9.5 : 5.6) * Ease.quartOut(u), k: 1 - u * u};
    });
  const TIDES = [0, 0.7, -0.5, 0.4, -0.2, 0.8, -0.4, 0.5];
  const tide = at.reduce((v, b, i) => v + (f >= b ? ((TIDES[i] ?? 0) - (i ? TIDES[i - 1] : 0)) * Ease.quartOut(clamp01((f - b) / 12)) : 0), 0);
  const relief = {tide, ripples: rings.map((q) => ({r: q.r / cell, a: (q.bar ? 2.6 : 2.1) * q.k}))};
  const tunnel = {rings: 13, spacing: 3.6, radius: 4.7, travel, twist: 0.022, roll: Math.PI / 4, clear: 12.6 * (1 - prog(f, t.burst - 4, 12, Ease.quartIn))};

  return (
    <Shake hits={[t.swap, t.burst]} amp={18} drift={0} seed={5} overscan={1.03}>
      <GroundPlate color={P.ink} ink={P.base} mode="plain" vignette={0} />
      {/* shaft, word and sound in one canvas, so everything turns together */}
      <Stage3D shadows lights={false} camera={camera} style={{transform: `scale(${hit})`}}>
        <group position={[0, 0, 9.6]}>
          <PolygonTunnel sides={4} {...tunnel} thickness={0.026 + 0.05 * dive} colors={shaft} fade={P.ink} mirror={false} />
          <ShaftMarks {...tunnel} color={P.base} fade={P.ink} font={theme.fonts.mono} />
        </group>
        {rings.map((q) => (
          <PingRing key={q.b} r={q.r} w={q.bar ? 0.075 * q.k + 0.012 : 0.034 * q.k + 0.008} z={-WORD.body * cell} color={mix(P.ink, q.bar ? P.accent : P.base, Math.min(1, q.k * 1.3))} />
        ))}
        {swapped ? (
          <VoxelWord key="cjk" {...vox} {...WORD} relief={relief} raise={raiseB} text="测深" weight={900} family={theme.fonts.cjkSerif} tracking={0.1} assemble={asmB} explode={burst} spread={9} colors={voxB} seed={8} />
        ) : (
          <VoxelWord key="latin" {...vox} {...WORD} relief={relief} raise={raiseA} text="FATHOM" weight={400} family={theme.fonts.display} tracking={0.03} assemble={asmA} spread={13} colors={voxA} seed={2} />
        )}
      </Stage3D>
      <SpeedLines count={84} color={P.base} inner={0.62 - 0.3 * dive} opacity={0.5 * dive + 0.35 * burst} seed={6} mode="ink" />

      {/* Z-front: neat-line, racing tapes, read-outs */}
      <NeatLine frame={f} start={t.cut - 30} shift={travel * 40} />
      <DepthTape value={depth} x={96} top={176} bottom={856} pxPerM={3.2} />
      <DepthTape value={depth * 0.1007 + 1} x={W - 96} top={204} bottom={930} side={-1} pxPerM={22} />
      {/* title blocks: read-outs never sit on a beam */}
      <Plate at={[58, 58, 560, 72]} />
      <Plate at={[1508, 58, 354, 120]} />
      <Plate at={[58, 882, 236, 140]} />
      <Plate at={[1428, 958, 434, 64]} />
      <TacticalHUD color={rgba(P.base, 0.9)} accent={P.primary} start={t.cut - 30} margin={58} title={swapped ? '测深 / FATHOM' : 'FATHOM / 测深'} labels={theme.lexicon} rulerShift={travel * 60} dense />
      <div style={{position: 'absolute', left: 78, top: 102}}>
        <KineticLine text={swapped ? '测 深 者 — THE SOUNDER — ECHO PENDING' : 'A DEEP-SEA SURVEY — SHAFT 04 — ECHO PENDING'} start={swapped ? t.swap : t.cut + 2} each={1} size={13} font={theme.fonts.mono} weight={500} color={P.base} tracking={0.3} />
      </div>
      <Mono style={{right: 74, top: 104, textAlign: 'right'}}>
        {`DEPTH  ${depth.toFixed(1).padStart(6, '0')} m\nP = ρgh  ${(1.013 + depth * 0.1007).toFixed(2).padStart(6, '0')} bar\nRANGE 10 994 m   PING ${swapped ? '04' : '03'}`}
      </Mono>
      <ImpactFrames at={[t.swap]} mode="primary" length={1}>
        <AbsoluteFill style={{backgroundImage: `radial-gradient(${P.ink} 20%, transparent 22%)`, backgroundSize: '9px 9px', opacity: 0.22}} />
        <div style={{position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -52%) scale(1.06)', fontFamily: theme.fonts.cjkSerif, fontWeight: 900, fontSize: 900, lineHeight: 1, letterSpacing: '0.06em', whiteSpace: 'nowrap', color: P.ink}}>测深</div>
        <Mono style={{left: 150, top: 98, color: P.ink}} size={15}>{'测 深 者 — THE SOUNDER'}</Mono>
      </ImpactFrames>
      <ImpactFrames at={[t.burst]} mode="negative-card" length={2}>
        <AbsoluteFill style={{backgroundImage: 'radial-gradient(currentColor 20%, transparent 22%)', backgroundSize: '9px 9px', opacity: 0.16}} />
        <div style={{position: 'absolute', left: -30, bottom: -210, fontFamily: theme.fonts.display, fontSize: 1040, lineHeight: 0.86, letterSpacing: '-0.01em', whiteSpace: 'nowrap'}}>{four(depth)}</div>
        <Mono style={{left: 150, top: 98, color: 'inherit'}} size={15}>{'ECHO PENDING — Δt = 2d / c'}</Mono>
      </ImpactFrames>
    </Shake>
  );
};

export const Act1: React.FC = () => {
  const f = useCurrentFrame();
  const beat = useBeat();
  const theme = useTheme();
  const firstBar = Math.max(0, beat.sheet.bars.findIndex((b) => b.f >= ACT1.from));
  const firstBeat = Math.max(0, beat.sheet.beats.findIndex((b) => b.f >= ACT1.from));
  const bar = (n: number) => beat.barFrame(firstBar + n) - ACT1.from;
  const bt = (n: number) => beat.beatFrame(firstBeat + n) - ACT1.from;
  const bars = [bar(0), bar(1), bar(2), bar(3)];
  const beats = Array.from({length: 16}).map((_, n) => bt(n));
  // 1B: cut on bar 2, word formed on beat 11, swap on bar 3, dive on beat 13, burst on beat 15
  const t = {cut: bar(2), formed: bt(11), swap: bar(3), dive: bt(13), burst: bt(15), end: ACT1.duration};
  const depth = depthAt(f, bars[1], t.cut, t.end);
  return (
    <AbsoluteFill style={{background: theme.palette.ink, overflow: 'hidden'}}>
      {f < bars[1] ? <Shot1A f={f} bars={bars} beats={beats} depth={depth} /> : f < t.cut ? <Shot1AMacro f={f} bars={bars} beats={beats} depth={depth} /> : <Shot1B f={f} t={t} beats={beats} depth={depth} />}
      {/* halftone fall-off at the edges instead of a gradient vignette */}
      <AbsoluteFill style={{backgroundImage: `radial-gradient(${rgba(theme.palette.ink, 0.9)} 34%, transparent 36%)`, backgroundSize: '7px 7px', maskImage: 'radial-gradient(ellipse 78% 78% at 50% 50%, transparent 62%, #000 100%)', WebkitMaskImage: 'radial-gradient(ellipse 78% 78% at 50% 50%, transparent 62%, #000 100%)', pointerEvents: 'none'}} />
      <Grain amount={0.12} size={0.8} />
    </AbsoluteFill>
  );
};
