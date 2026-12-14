// FATHOM · 4A · the survey dossier. A printed sheet on one module of 104 px (84 + gutter 20): ten modules on the left
// (72 to 1092), seven on the right (1140 to 1848), folds in the gutters. Left: radar, log, echo trace, title, name.
// Right: a seven-sided porthole with her stepping out of it. Nothing on the sheet touches anything else except her, the
// porthole and their shadow.
//   t.hit   the name alone, full sheet           t.grid  it locks into its cell, the sheet prints round it
//   t.neg   negative, stencil / t.mid blueprint  t.pos   positive, 测深者 is inked in   t.stamp  confirmed
// After t.settled only the instruments move: sweep, trace, lamp, ribbons, snow, the last digits. On the last bar the lamp
// asks once more and the ring runs under the whole sheet.
import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {clamp01, drift1, Ease, hash2, img, lerp, microDrift, mix, prog, punch, ratchet, rgba, ShaderLayer, shakeAt, speedRamp, useBeat, useTheme} from '@arsenal';
import type {Palette} from '@arsenal';
import {ClipFx, LitHero} from '../act3/fx';
import {aim, Big, BigClip, dotPath, env, H, HA, HB, InkBar, inkOf, land, rays, Reg, Svg, Ticks, typed, W, widthAt} from '../act3/kit';
import type {Pt} from '../act3/kit';

export type Times = {hit: number; grid: number; neg: number; mid: number; pos: number; stamp: number; settled: number; last: number; beats: number[]};
const U = 104;
const X = (i: number) => 72 + U * i; // column starts of the left block
const R = (i: number) => 1140 + U * i; // column starts of the right block
const L = X(0);
const M = 1092; // right edge of the left block
const G1 = R(0);
const E = 1848; // right edge of the content
const MID = X(4); // log, second head, name in English
const COL = X(8); // the narrow column: portrait, live lamp, bar code
const TOP = 140;
const FOOT = 894; // title and porthole stand on this line
const NAME = 938;
const LAST = 1022; // last line of type on the sheet
const PR = 355;
const PORT: Pt = [(G1 + E) / 2, FOOT - (PR + 8) * 0.90097];
const FOLDS = [478, 1116, 1754];

type Ctx = {f: number; t: Times; K: string; G: string; C: Palette; neg: boolean; p: (start: number, dur?: number) => number};

const hept = (r: number, turn = 0, n = 7) =>
  Array.from({length: n}, (_, i) => {
    const a = ((-90 + turn + (i * 360) / n) * Math.PI) / 180;
    return `${i ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
  }).join('') + 'Z';

/** One closed depth contour: a circle pushed about by four slow waves. The phase runs with log r, so neighbours never cross. */
const contour = (cx: number, cy: number, r: number, seed: number, sx = 1, sy = 1, flow = 0) => {
  let d = '';
  const n = 160;
  const ph = 0.9 * Math.log(1 + r / 60);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    let k = 1;
    for (let j = 2; j < 6; j++) k += (0.14 / j) * Math.sin(j * a + hash2(j, seed) * 6.28 + flow * (j % 2 ? 1 : -1) + ph * j);
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * r * k * sx).toFixed(1)} ${(cy + Math.sin(a) * r * k * sy).toFixed(1)}`;
  }
  return `${d}Z`;
};

type Face = 'sans' | 'mono' | 'serif' | 'display' | 'cjk';
const T: React.FC<{x: number; y: number; s: number; c: string; f?: Face; w?: number; ls?: number; a?: 'start' | 'middle' | 'end'; i?: boolean; o?: number; children: React.ReactNode}> = ({x, y, s, c, f = 'sans', w = 600, ls = 0, a = 'start', i, o = 1, children}) => {
  const theme = useTheme();
  // tracking is added after the last letter too: pull right-aligned and centred lines back by it
  const fix = a === 'end' ? ls : a === 'middle' ? ls / 2 : 0;
  return (
    <text x={x + fix} y={y} fontFamily={f === 'display' ? `${theme.fonts.display}, ${theme.fonts.sans}` : theme.fonts[f]} fontWeight={f === 'display' ? 400 : w} fontSize={s} letterSpacing={ls} textAnchor={a} fontStyle={i ? 'italic' : 'normal'} fill={c} opacity={o} style={{whiteSpace: 'pre'}}>
      {children}
    </text>
  );
};
/** Types on from the right end: the part that is already set never moves. */
const typedR = (s: string, f: number, start: number, perFrame: number) => {
  const n = Math.max(0, Math.floor((f - start) * perFrame));
  return n <= 0 ? '' : s.slice(-n);
};
/** A block is printed in one go: there or not there, then it settles the last few px. */
const Print: React.FC<{f: number; at: number; dx?: number; dy?: number; children: React.ReactNode}> = ({f, at, dx = 0, dy = 14, children}) => {
  if (f < at) return null;
  const k = 1 - Ease.expoOut(clamp01((f - at + 1) / 8));
  return <g transform={`translate(${dx * k} ${dy * k})`}>{children}</g>;
};

// ---- header ----------------------------------------------------------------------------------
const Header: React.FC<Ctx> = ({f, t, K, G, C, p}) => {
  const g = t.grid;
  const run = p(g - 2, 11);
  return (
    <g>
      <circle cx={L + 17} cy={76} r={16} fill="none" stroke={K} strokeWidth={4} />
      <circle cx={L + 17} cy={76} r={5} fill={C.primary} />
      <T x={L + 48} y={84} s={25} c={K} w={700} ls={3.2}>{typed('DEPTH SOUNDING SHEET', f, g - 2, 4)}</T>
      <T x={MID} y={84} s={25} c={K} w={500} ls={3.2}>{typed('SURVEYOR DOSSIER', f, g, 3)}</T>
      <T x={COL} y={83} s={17} c={K} f="mono" ls={1.6}>{typed('CHART DATUM LAT', f, g + 1, 3)}</T>
      <T x={G1} y={83} s={17} c={K} f="mono" ls={1.6}>{typed('11°21′N  142°12′E  −10 994 m', f, g + 2, 4)}</T>
      <Print f={f} at={g} dx={40} dy={0}>
        <rect x={R(5)} y={54} width={E - R(5)} height={42} fill={K} />
        <T x={(R(5) + E) / 2} y={84} s={25} c={G} w={700} ls={3.2} a="middle">FTM–007</T>
      </Print>
      <rect x={L} y={108} width={(E - L) * run} height={6} fill={K} />
      <rect x={E - (E - L) * run} y={119} width={(E - L) * run} height={1.6} fill={K} />
    </g>
  );
};

// ---- radar -----------------------------------------------------------------------------------
const AXES: [string, number][] = [['DEPTH', 1], ['RANGE', 0.86], ['PRESSURE', 0.97], ['ECHO', 0.62], ['LIGHT', 0.34], ['NERVE', 0.9]];
const Radar: React.FC<Ctx & {sweep: number}> = ({f, t, K, G, C, p, sweep}) => {
  const [cx, cy, r0] = [255, 318, 136];
  const at = (i: number, r: number): Pt => [cx + Math.cos(((-90 + 60 * i) * Math.PI) / 180) * r, cy + Math.sin(((-90 + 60 * i) * Math.PI) / 180) * r];
  const ring = (r: number) => `M${[0, 1, 2, 3, 4, 5].map((i) => at(i, r).map((v) => v.toFixed(1)).join(' ')).join('L')}Z`;
  const kick = env(f, t.beats, 0.3);
  const again = env(f, [t.last], 0.2);
  const val = (i: number) => AXES[i][1] * Ease.backOut(clamp01((f - t.grid - 2 - i * 1.4) / 9), 1.3) * (1 - 0.035 * kick * (i % 2) - 0.2 * again * (0.4 + hash2(i, 12)));
  const data = `M${[0, 1, 2, 3, 4, 5].map((i) => at(i, Math.max(0.5, val(i) * r0)).map((v) => v.toFixed(1)).join(' ')).join('L')}Z`;
  const open = p(t.grid - 1, 8);
  const far = r0 * 1.3;
  return (
    <g>
      <defs>
        <clipPath id="a4-hex">
          <path d={ring(r0)} />
        </clipPath>
      </defs>
      <g transform={`translate(${cx} ${cy}) scale(${open}) translate(${-cx} ${-cy})`}>
        {[1, 0.8, 0.6, 0.4, 0.2].map((r, i) => (
          <path key={r} d={ring(r0 * r)} fill={i % 2 ? G : rgba(K, 0.07)} stroke={K} strokeWidth={i ? 1.2 : 3} />
        ))}
        {AXES.map((_, i) => (
          <line key={i} x1={cx} y1={cy} x2={at(i, r0)[0]} y2={at(i, r0)[1]} stroke={K} strokeWidth={1.2} />
        ))}
        {/* the teal plate sits a hair off its outline, as on the chart */}
        <path d={data} fill={C.primary} transform="translate(3.5 3)" />
        {/* the sweep: a fan of nine blades behind the leading edge */}
        <g clipPath="url(#a4-hex)">
          {Array.from({length: 9}).map((_, i) => {
            const a = ((sweep - i * 5) * Math.PI) / 180;
            const b = ((sweep - i * 5 - 5) * Math.PI) / 180;
            return <path key={i} d={`M${cx} ${cy}L${cx + Math.cos(a) * far} ${cy + Math.sin(a) * far}L${cx + Math.cos(b) * far} ${cy + Math.sin(b) * far}Z`} fill={K} fillOpacity={0.34 * (1 - i / 9)} />;
          })}
          <line x1={cx} y1={cy} x2={cx + Math.cos((sweep * Math.PI) / 180) * far} y2={cy + Math.sin((sweep * Math.PI) / 180) * far} stroke={K} strokeWidth={3} />
        </g>
        <path d={data} fill="none" stroke={K} strokeWidth={4} strokeLinejoin="miter" />
        {AXES.map((_, i) => {
          const q = at(i, val(i) * r0);
          return <rect key={i} x={q[0] - 6} y={q[1] - 6} width={12} height={12} fill={i === 0 ? C.accent : G} stroke={K} strokeWidth={3} transform={`rotate(45 ${q[0]} ${q[1]})`} />;
        })}
      </g>
      {AXES.map(([name, v], i) => {
        const n = String(Math.round(100 * v * clamp01((f - t.grid - 3 - i) / 9))).padStart(2, '0');
        const q = at(i, r0);
        if (i === 0 || i === 3) {
          const y = i ? LAST - 530 : TOP + 26;
          return (
            <Print key={name} f={f} at={t.grid + 2 + i} dy={i ? 12 : -12}>
              <T x={cx - 5} y={y - 1} s={18} c={K} w={700} ls={2} a="end">{name}</T>
              <T x={cx + 9} y={y} s={30} c={K} f="display" ls={0.6}>{n}</T>
            </Print>
          );
        }
        const r = i < 3;
        const x = q[0] + (r ? 14 : -14);
        return (
          <Print key={name} f={f} at={t.grid + 2 + i} dx={r ? 14 : -14} dy={0}>
            <T x={x} y={q[1] - 9} s={18} c={K} w={700} ls={2} a={r ? 'start' : 'end'}>{name}</T>
            <T x={x} y={q[1] + 24} s={30} c={K} f="display" ls={0.6} a={r ? 'start' : 'end'}>{n}</T>
          </Print>
        );
      })}
    </g>
  );
};

// ---- log ---------------------------------------------------------------------------------------
const ROW = 58;
const PHOTO = {x: COL, y: TOP, w: M - COL, h: ROW * 4 + 1.6};
const CAP = 24; // caption bar of the portrait
const beatNo = (f: number, beats: number[]) => {
  let n = 0;
  for (let i = 0; i < beats.length; i++) if (f >= beats[i]) n = i;
  return n;
};
const Log: React.FC<Ctx> = ({f, t, K, G, C, p, neg}) => {
  const theme = useTheme();
  // read-outs keep living: the last digit moves once per beat, never faster than it can be read
  const n = beatNo(f, t.beats);
  const rows: [string, string][] = [
    ['DEPTH', '10 994 m'],
    ['PRESSURE', `1 086.${[4, 2, 5, 3, 4, 6, 4, 5, 3, 4][n % 10]} bar`],
    ['SONAR', '12 kHz'],
    ['ECHO', '208 / 208'],
    ['POSITION', '11°21′N  142°12′E'],
    ['DRIFT', `0.3 kn   21${[4, 4, 5, 4, 3, 4, 4, 5, 4, 4][n % 10]}°`],
  ];
  const adv = (s: string, size: number, fam: string, w: number, ls: number) => ((inkOf(s, fam, w, ls / size).l + inkOf(s, fam, w, ls / size).r) * size) / 1000;
  return (
    <g>
      {rows.map(([k, v], i) => {
        const y = TOP + ROW * i;
        const right = i < 4 ? X(7) + U - 20 : M;
        const start = t.grid + 1 + i * 1.5;
        const o = p(start, 7);
        if (f < start) return null;
        const a = MID + 30 + adv(k, 20, theme.fonts.sans, 700, 2) + 16;
        const b = right - adv(v, 31, theme.fonts.display, 400, 0.8) - 14;
        return (
          <g key={k}>
            <rect x={MID} y={y} width={(right - MID) * o} height={i === 0 ? 4 : 1.6} fill={K} />
            <T x={MID} y={y + 39} s={14} c={K} f="mono" w={500}>{`0${i + 1}`}</T>
            <T x={MID + 30} y={y + 39} s={20} c={K} w={700} ls={2}>{k}</T>
            {o > 0.97 && b > a + 12 ? <line x1={b - Math.floor((b - a) / 9) * 9} x2={b} y1={y + 38} y2={y + 38} stroke={K} strokeWidth={2} strokeLinecap="round" strokeDasharray="0.01 9" strokeOpacity={0.55} /> : null}
            <T x={right} y={y + 42} s={31} c={K} f="display" ls={0.8} a="end">{typedR(v, f, start + 1, 2.2)}</T>
          </g>
        );
      })}
      <rect x={MID} y={TOP + ROW * 6} width={(M - MID) * p(t.grid + 9, 8)} height={4} fill={K} />
      {/* frame of the portrait, the picture itself is a canvas below */}
      {f >= t.grid + 2 ? (
        <g>
          <rect x={PHOTO.x + 2} y={PHOTO.y + 2} width={PHOTO.w - 4} height={PHOTO.h - 4} fill="none" stroke={K} strokeWidth={4} />
          <rect x={PHOTO.x} y={PHOTO.y + PHOTO.h - CAP} width={PHOTO.w} height={CAP} fill={neg ? G : K} stroke={K} strokeWidth={neg ? 2 : 0} />
          <rect x={PHOTO.x} y={PHOTO.y + PHOTO.h - CAP} width={PHOTO.w} height={3} fill={C.primary} />
          <T x={PHOTO.x + 12} y={PHOTO.y + PHOTO.h - 7} s={14} c={neg ? K : G} f="mono" ls={1.6}>{`PLATE ${n % 2 ? 'B' : 'A'}`}</T>
          <T x={PHOTO.x + PHOTO.w - 12} y={PHOTO.y + PHOTO.h - 7} s={14} c={neg ? K : G} f="mono" ls={1.6} a="end">ADS-07</T>
        </g>
      ) : null}
    </g>
  );
};

// ---- echo trace ----------------------------------------------------------------------------------
const Trace: React.FC<Ctx & {travel: number}> = ({f, t, K, G, C, p, travel}) => {
  const [y, h] = [540, 22];
  const x1 = COL - 20;
  const n = 240;
  let d = '';
  const peak = 0.71;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const s = u * 40 + travel * 0.05;
    const noise = drift1(s * 2.1, 4) * 0.2 + drift1(s * 5.3, 9) * 0.12;
    const back = Math.exp(-Math.pow((u - peak) / 0.016, 2)) * (0.92 + 0.2 * env(f, t.beats, 0.25)) + Math.exp(-Math.pow((u - 0.035) / 0.011, 2)) * 1.05;
    const ring = Math.exp(-Math.max(0, u - peak) * 17) * (u > peak ? 0.42 : 0) * Math.sin(i * 1.3);
    d += `${i ? 'L' : 'M'}${(L + u * (x1 - L)).toFixed(1)} ${(y - h * (noise + back * (i % 2 ? 1 : -1) + ring)).toFixed(1)}`;
  }
  const o = p(t.grid + 7, 12);
  const px = L + peak * (x1 - L);
  // the measured interval, from the call to its answer
  const [da, db] = [L + 0.035 * (x1 - L) + 24, px - 22];
  const dm = (da + db) / 2;
  const dq = p(t.grid + 12, 9);
  const dy = 570;
  return (
    <g>
      <defs>
        <clipPath id="a4-trace">
          <rect x={L} y={y - 40} width={(x1 - L) * o} height={80} />
        </clipPath>
      </defs>
      <g clipPath="url(#a4-trace)">
        <line x1={L} x2={x1} y1={y} y2={y} stroke={K} strokeWidth={1} strokeOpacity={0.5} />
        <path d={d} fill="none" stroke={K} strokeWidth={2.2} strokeLinejoin="round" />
        <rect x={px - 13} y={y - 28} width={26} height={56} fill="none" stroke={C.primary} strokeWidth={4} />
      </g>
      {dq > 0 ? (
        <g stroke={K} strokeWidth={1.6} fill="none">
          <path d={`M${dm - 52} ${dy}H${lerp(dm - 52, da, dq)}M${dm + 52} ${dy}H${lerp(dm + 52, db, dq)}`} />
          {dq > 0.98 ? <path d={`M${da + 9} ${dy - 5}L${da} ${dy}L${da + 9} ${dy + 5}M${db - 9} ${dy - 5}L${db} ${dy}L${db - 9} ${dy + 5}`} /> : null}
        </g>
      ) : null}
      <T x={dm} y={dy + 5} s={15} c={K} f="mono" ls={1} a="middle" o={dq > 0 ? 1 : 0}>Δt 14.6 s</T>
      <Print f={f} at={t.grid + 8} dx={30} dy={0}>
        <rect x={COL} y={y - 19} width={M - COL} height={38} fill={K} />
        <circle cx={COL + 20} cy={y} r={6 + 2.5 * env(f, t.beats, 0.2)} fill={C.accent} />
        <T x={COL + 38} y={y + 7} s={19} c={G} w={700} ls={1.8}>ECHO LIVE</T>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const v = clamp01(0.3 + 0.42 * Math.abs(drift1(f / 5 + i * 7, 60 + i)) + 0.5 * env(f, t.beats, 0.16) * (1 - i / 9));
          return <rect key={i} x={M - 50 + i * 6.5} y={y + 9 - 20 * v} width={4} height={20 * v} fill={G} />;
        })}
      </Print>
    </g>
  );
};

// ---- title -----------------------------------------------------------------------------------------
const Title: React.FC<Ctx & {flow: number}> = ({f, t, K, C, neg, flow}) => {
  const fam = useTheme().fonts.display;
  const unit = 1 / widthAt('FATHOM', 1, fam);
  const full: [number, number, number, number] = [60, (H - 1800 * unit) / 2, 1800, 1800 * unit];
  const ch = (M - L) * unit;
  const cell: [number, number, number, number] = [L, FOOT + ch * 0.011 - ch, M - L, ch]; // the O overshoots the line, the F stands on it
  const s = f < t.grid ? 0 : speedRamp(clamp01((f - t.grid + 1.8) / 16), {hit: 0.3, drift: 0.012});
  const swell = 1 + 0.014 * Ease.quartOut(clamp01((f - t.hit) / (t.grid - t.hit)));
  const big = full.map((v, i) => (i < 2 ? v - (full[i + 2] * (swell - 1)) / 2 : v * swell));
  const box = big.map((v, i) => lerp(v, cell[i], s)) as [number, number, number, number];
  const slip = (16 + 60 * Math.exp(-0.35 * Math.max(0, f - t.hit - 1))) * (1 - s);
  const lines = useMemo(() => Array.from({length: 38}, (_, i) => i), []);
  return (
    <g>
      <defs>
        <BigClip id="a4-title" text="FATHOM" box={box} />
      </defs>
      {slip > 0.6 ? <Big text="FATHOM" kern box={[box[0] - slip, box[1] + slip * 0.8, box[2], box[3]]} fill={C.primary} /> : null}
      <Big text="FATHOM" kern box={box} fill={K} />
      {/* the sheet's own contours run through the letters, one shade off the ink */}
      <g clipPath="url(#a4-title)">
        {lines.map((i) => (
          <path key={i} d={contour(box[0] + box[2] * 0.3, box[1] + box[3] * 1.15, (20 + i * 27 + (flow % 135)) * (box[2] / 1020), 31, 1.5, 0.9, flow * 0.004)} fill="none" stroke={mix(K, C.primary, neg ? 0.5 : 0.46)} strokeWidth={i % 5 === 0 ? 2.8 : 1.2} />
        ))}
      </g>
      {f < t.grid ? (
        <g>
          <rect x={60} y={96} width={1800} height={6} fill={K} />
          <rect x={60} y={H - 102} width={1800} height={6} fill={K} />
          <T x={60} y={78} s={25} c={K} w={700} ls={3.2}>IDENTIFIED</T>
          <T x={1860} y={78} s={25} c={K} w={700} ls={3.2} a="end">SHEET 07 / 07</T>
          <T x={60} y={H - 52} s={19} c={K} f="mono" ls={2}>1 FATHOM = 1.8288 m = TWO OPEN ARMS</T>
          <T x={1860} y={H - 52} s={19} c={K} f="mono" ls={2} a="end">−10 994 m</T>
        </g>
      ) : null}
    </g>
  );
};

// ---- name, gloss, bar code ---------------------------------------------------------------------------
const Name: React.FC<Ctx> = ({f, t, K, p}) => {
  const theme = useTheme();
  const h = LAST - NAME;
  const chars: [string, string][] = [['测', 'MEASURE'], ['深', 'DEEP'], ['者', 'ONE WHO']];
  return (
    <g>
      <rect x={L} y={916} width={(M - L) * p(t.grid + 7, 10)} height={4} fill={K} />
      {chars.map(([ch, gloss], i) => {
        const at = t.grid + 7 + i * 2;
        if (f < at) return null;
        const ink = f < t.pos ? 0 : clamp01((f - t.pos - i * 2.4 + 1.2) / 4);
        const s = ink > 0 ? 1 + 0.55 * (1 - Ease.expoOut(ink)) : 1;
        const bx = X(i);
        const ly = NAME + 9 + (i * (h - 9)) / 2;
        return (
          <g key={ch}>
            <g transform={`translate(${bx + 42} ${NAME + h / 2}) scale(${s}) translate(${-bx - 42} ${-NAME - h / 2})`}>
              <Big text={ch} box={[bx, NAME, 84, h]} font={theme.fonts.cjkSerif} weight={900} fill={ink > 0 ? K : 'none'} stroke={ink > 0 ? undefined : K} sw={1.8} />
            </g>
            <T x={X(3)} y={ly + 1} s={14} c={K} f="cjk" w={700}>{ch}</T>
            <T x={X(3) + 21} y={ly} s={13} c={K} f="mono" w={600} ls={0.6}>{typed(gloss, f, at + 1, 2)}</T>
          </g>
        );
      })}
      <Big text="THE SOUNDER" kern box={[MID, NAME, null, 52]} fill={K} char={(i) => ({y: 54 * (1 - Ease.expoOut(clamp01((f - t.grid - 9 - i * 0.6) / 7))), o: f >= t.grid + 9 + i * 0.6 ? 1 : 0})} />
      <T x={MID} y={LAST - 2} s={24} c={K} f="serif" i w={500}>{typed('she measures the dark by its answer', f, t.pos + 5, 2.2)}</T>
      {f >= t.grid + 10 ? (
        <g>
          {Array.from({length: 42}).map((_, i) => {
            const w = [2, 2, 3, 5][Math.floor(hash2(i, 61) * 4)] * 0.82;
            const bx = i === 41 ? M - w : COL + (i * (M - COL)) / 42; // 42 bars, the last one ends on the column edge
            return <rect key={i} x={bx} y={NAME} width={w} height={60 * Ease.expoOut(clamp01((f - t.grid - 9 - i * 0.16) / 7))} fill={K} />;
          })}
          <T x={COL} y={LAST} s={15} c={K} f="mono" ls={2.1}>FTM 007 10994 208</T>
        </g>
      ) : null}
    </g>
  );
};

// ---- porthole -----------------------------------------------------------------------------------------
/** Radius of the lamp's ping, g frames after its beat. The last one leaves the glass and runs under the sheet. */
const ping = (g: number, last: boolean) => (last ? 40 + 1780 * speedRamp((g + 1) / 30, {hit: 0.12, drift: 0.8}) : 40 + 520 * Ease.quartOut(clamp01((g + 1) / 30)));
const Porthole: React.FC<Ctx & {flow: number; click: number; lamp: Pt}> = ({f, t, K, G, C, neg, flow, click, lamp}) => {
  const pop = f < t.grid ? 0 : Ease.backOut(clamp01((f - t.grid + 2.6) / 8), 1.2);
  const turn = -51.43 * (1 - Ease.quartOut(clamp01((f - t.grid + 2) / 10)));
  const water = neg ? mix(C.ink, C.primary, 0.42) : C.primary;
  const line = neg ? C.primary : mix(C.primary, C.base, 0.5);
  const tide = useMemo(() => dotPath({box: [-PR, -40, 2 * PR, PR + 60], cell: 15, ang: 0.5236, tone: (_x, y) => clamp01((y + 10) / 366) * 1.1}), []);
  const beams = useMemo(() => rays(70, -PR - 160, 200, 1100, 11, 8, [2, 7], 60, 120), []);
  const [mx, my] = [13, -176]; // the pale disc behind her head
  if (pop <= 0) return null;
  return (
    <g transform={`translate(${PORT[0]} ${PORT[1]}) scale(${pop})`}>
      <defs>
        <clipPath id="a4-port">
          <path d={hept(PR - 14, turn)} />
        </clipPath>
      </defs>
      {/* cast shadow of the frame on the sheet */}
      <path d={hept(PR + 8, turn)} fill={K} fillOpacity={neg ? 0 : 0.16} transform="translate(14 16)" />
      <path d={hept(PR + 8, turn)} fill={K} />
      <path d={hept(PR - 4, turn)} fill="none" stroke={G} strokeWidth={2} />
      <g clipPath="url(#a4-port)">
        <rect x={-PR} y={-PR} width={2 * PR} height={2 * PR} fill={water} />
        <path d={beams} fill={line} fillOpacity={neg ? 0.3 : 0.42} />
        {Array.from({length: 14}).map((_, i) => (
          <path key={i} d={contour(-60, 40, 30 + i * 38 + (flow % 38), 17, 1.12, 0.92, flow * 0.003)} fill="none" stroke={neg ? C.base : C.ink} strokeOpacity={neg ? 0.4 : 0.5} strokeWidth={i % 4 === 1 ? 3 : 1.4} />
        ))}
        <circle cx={mx} cy={my} r={120} fill={neg ? C.ink : C.base} />
        <circle cx={mx} cy={my} r={136} fill="none" stroke={neg ? C.ink : C.base} strokeWidth={3} strokeDasharray="3 9" transform={`rotate(${click} ${mx} ${my})`} />
        <path d={tide} fill={C.ink} transform={`translate(0 ${6 * Math.sin(f / 22)})`} />
        {Array.from({length: 46}).map((_, i) => {
          const z = hash2(i, 92);
          const y = ((hash2(i, 91) * 800 - f * (0.6 + z * 1.6)) % 800 + 800) % 800;
          return <circle key={i} cx={hash2(i, 90) * 2 * PR - PR + 8 * Math.sin(f / 26 + i)} cy={y - 400} r={1.3 + z * 2.6} fill={C.base} fillOpacity={0.85} />;
        })}
        {/* the lamp keeps asking */}
        {t.beats.map((b, i) => {
          const g = f - b;
          if (b < t.pos || i % 2 || g < 0 || g > 30) return null;
          const q = b === t.last ? 0.45 : Ease.quartOut(clamp01((g + 1) / 30));
          return <circle key={b} cx={lamp[0] - PORT[0]} cy={lamp[1] - PORT[1]} r={ping(g, b === t.last)} fill="none" stroke={C.accent} strokeWidth={5 * (1 - q) + 0.5} strokeOpacity={1 - q} />;
        })}
      </g>
      <path d={hept(PR - 14, turn)} fill="none" stroke={C.ink} strokeWidth={5} />
      {Array.from({length: 7}).map((_, i) => {
        const a = ((-90 + turn + (i * 360) / 7) * Math.PI) / 180;
        const r = PR - 13;
        return (
          <g key={i} transform={`translate(${Math.cos(a) * r} ${Math.sin(a) * r}) rotate(${click * 2 + i * 33})`}>
            <circle r={17} fill={G} stroke={K} strokeWidth={5} />
            <path d="M-8 0H8" stroke={K} strokeWidth={4} />
          </g>
        );
      })}
    </g>
  );
};

/** What stands in the four free corners round the porthole. */
const Notes: React.FC<Ctx & {lamp: Pt; helmet: Pt}> = ({f, t, K, G, C, p, lamp, helmet}) => {
  const a = p(t.grid + 6, 8);
  const b = p(t.grid + 9, 8);
  const st = f < t.stamp ? 0 : clamp01((f - t.stamp + 1.4) / 4);
  const [sx, sy] = [E - 75, 960];
  // leaders: they end on the thing they name, and change ink where they cross the glass
  const rim: Pt = [helmet[0] - 45, helmet[1] - 30];
  const glass: Pt = [lamp[0] + 21, lamp[1] + 20];
  const suit = `M${G1} 192H${R(2) - 20}L${rim[0]} ${rim[1]}`;
  const beacon = `M${glass[0]} ${glass[1]}L1746 820H${E}`;
  return (
    <g>
      {/* top left: the suit */}
      <Print f={f} at={t.grid + 6} dx={-24} dy={0}>
        <T x={G1} y={TOP + 15} s={21} c={K} w={700} ls={2}>HARD-SHELL SUIT ADS-07</T>
        <T x={G1} y={TOP + 38} s={15} c={K} f="mono" ls={1}>1 086 bar RATED</T>
      </Print>
      <path d={suit} fill="none" stroke={K} strokeWidth={2} strokeDasharray={`${560 * a} 560`} />
      <circle cx={rim[0]} cy={rim[1]} r={6 * a} fill={K} />
      {/* top right: the sheet number */}
      <Print f={f} at={t.grid + 5} dx={30} dy={0}>
        <Big text="07" box={[E, TOP, null, 92]} align="r" fill={K} />
        <T x={E - 116} y={TOP + 12} s={17} c={K} w={700} ls={2} a="end">SHEET</T>
      </Print>
      {/* right: the lamp */}
      <path d={beacon} fill="none" stroke={K} strokeWidth={2} strokeDasharray={`${300 * b} 300`} />
      <g transform={`translate(${PORT[0]} ${PORT[1]})`} clipPath="url(#a4-port)">
        <g transform={`translate(${-PORT[0]} ${-PORT[1]})`}>
          <path d={beacon} fill="none" stroke={C.base} strokeWidth={2} strokeDasharray={`${300 * b} 300`} />
          <circle cx={glass[0]} cy={glass[1]} r={6 * b} fill={C.base} stroke={C.ink} strokeWidth={2} />
        </g>
      </g>
      <Print f={f} at={t.grid + 9} dx={24} dy={0}>
        <T x={E} y={810} s={21} c={K} w={700} ls={2} a="end">LAMP 05</T>
        <T x={E} y={842} s={15} c={K} f="mono" ls={1} a="end">12 kHz</T>
      </Print>
      {/* bottom left: her scale. 2 140 mm are 663 px on the sheet, a third of a fathom is 188 */}
      <Print f={f} at={t.grid + 9} dx={-24} dy={0}>
        <T x={G1} y={NAME + 10} s={15} c={K} f="mono">0</T>
        <T x={R(2) - 20} y={NAME + 10} s={15} c={K} f="mono" a="end">1/3 fm</T>
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={G1 + 1 + i * 46.5} y={NAME + 21} width={46.5} height={10} fill={i % 2 ? G : K} stroke={K} strokeWidth={2} />
        ))}
        <T x={G1} y={LAST - 22} s={21} c={K} w={700} ls={2}>HEIGHT 2 140 mm</T>
        <T x={G1} y={LAST} s={15} c={K} f="mono" ls={1}>IN SUIT</T>
      </Print>
      {/* the stamp lands on the beat */}
      {st > 0 ? (
        <g transform={`translate(${sx} ${sy}) rotate(${-11 + 14 * (1 - Ease.expoOut(st))}) scale(${1 + 0.9 * (1 - Ease.expoOut(st))})`}>
          <circle r={72} fill="none" stroke={C.primary} strokeWidth={6} />
          <circle r={48} fill="none" stroke={C.primary} strokeWidth={2.4} />
          <path id="a4-arc" d="M0 54A54 54 0 1 1 0.1 54" fill="none" />
          <text fontFamily={useTheme().fonts.sans} fontWeight={700} fontSize={17} letterSpacing={3.05} fill={C.primary}>
            <textPath href="#a4-arc">CONTACT CONFIRMED · 208 ECHOES ·</textPath>
          </text>
          <Big text="10 994" box={[0, -16, 72, 32]} align="c" fill={C.primary} />
        </g>
      ) : null}
    </g>
  );
};

// ---- the sheet -------------------------------------------------------------------------------------------
export const Dossier: React.FC<{t: Times; len: number}> = ({t, len}) => {
  const f = useCurrentFrame();
  const beat = useBeat();
  const C = useTheme().palette;
  const flash = f < t.hit + 2;
  const neg = (f >= t.neg && f < t.pos) || flash;
  const G = f === t.hit + 1 ? C.primary : neg ? C.ink : C.base;
  const K = neg ? C.base : C.ink;
  const p = (start: number, dur = 10) => prog(f, start, dur, Ease.expoOut);
  const ctx: Ctx = {f, t, K, G, C, neg, p};

  const settle = speedRamp(f / len, {hit: 0.2, drift: 0.2});
  const d = microDrift(f, 5, 70, 41);
  const s = shakeAt(f, [t.hit, t.grid, t.neg, t.pos, t.stamp], 13, 9);
  const scale = (1.03 - 0.03 * settle) * punch(f, [t.neg, t.mid, t.pos, t.stamp], 0.016, 0.34);

  // her place on the sheet
  const come = Ease.expoOut(clamp01((f - t.grid + 1.2) / 10));
  const bob = 5 * Math.sin(f / 24);
  const v = aim({src: HA.mid, at: [PORT[0] / W, (581 + bob + 980 * (1 - come)) / H], zoom: 0.824, rot: 0.012 * Math.sin(f / 33), ta: HA.ta});
  const lamp = land(v, HA.lamp, HA.ta);
  const helmet = land(v, HA.helmet, HA.ta);
  const pulse = env(f, t.beats, 0.13);
  const on = f >= t.grid;
  const flow = ratchet(beat, 0.5, 3);
  const n = beatNo(f, t.beats);
  const b = n % 2 === 1;
  const face = aim({src: [0.578, 0.316], at: [(PHOTO.x + PHOTO.w / 2) / W, (PHOTO.y + (PHOTO.h - CAP) / 2) / H], zoom: 1.28 + 0.05 * pulse, ta: HB.ta});
  const far = f - t.last;

  return (
    <AbsoluteFill style={{background: G, overflow: 'hidden'}}>
      <AbsoluteFill style={{transform: `translate(${d.x + s.x}px, ${d.y + s.y}px) rotate(${(1 - settle) * -0.7 + d.r * 0.6 + s.r}deg) scale(${scale})`}}>
        {/* paper: ruling on the module, folds in the gutters, print control */}
        <Svg>
          <defs>
            {[L, G1].map((x, i) => (
              <pattern key={x} id={`a4-rule${i}`} width={U / 2} height={ROW} patternUnits="userSpaceOnUse" patternTransform={`translate(${x} ${TOP})`}>
                <path d={`M0 ${ROW}V0H${U / 2}`} fill="none" stroke={K} strokeWidth={1} strokeOpacity={0.1} />
              </pattern>
            ))}
          </defs>
          <rect x={-60} y={-60} width={FOLDS[1] + 60} height={H + 120} fill="url(#a4-rule0)" />
          <rect x={FOLDS[1]} y={-60} width={W - FOLDS[1] + 60} height={H + 120} fill="url(#a4-rule1)" />
          {on && far >= 0 && far <= 29 ? (
            <circle cx={lamp[0]} cy={lamp[1]} r={ping(far, true)} fill="none" stroke={C.primary} strokeWidth={5 * (1 - Ease.quartOut(clamp01((far + 1) / 30))) + 2} />
          ) : null}
          {on ? (
            <g>
              {FOLDS.map((x, i) => (
                <g key={x}>
                  <rect x={i === 1 ? x : x - 7} y={-60} width={7} height={H + 120} fill={K} fillOpacity={neg ? 0 : 0.055} />
                  <line x1={x} x2={x} y1={-60} y2={H + 60} stroke={K} strokeWidth={1} strokeOpacity={0.16} />
                </g>
              ))}
              <rect x={36} y={30} width={W - 72} height={H - 60} fill="none" stroke={K} strokeWidth={1.6} />
              {[[36, 30], [W - 36, 30], [36, H - 30], [W - 36, H - 30]].map(([x, y], i) => (
                <Reg key={i} x={x} y={y} color={K} r={11} sw={1.8} />
              ))}
              <InkBar x={PORT[0] - 54} y={H - 39} s={18} colors={[C.ink, mix(C.ink, C.primary, 0.5), C.primary, mix(C.primary, C.base, 0.5), C.base, C.accent]} stroke={K} />
              <Ticks x={L} y={H - 30} len={M - L} step={U / 8} major={8} color={K} size={[-6, -12]} shift={ratchet(beat, 0.8, 0)} sw={1.3} />
              <g transform={`translate(58 ${LAST}) rotate(-90)`}>
                <T x={0} y={0} s={12} c={K} f="mono" ls={2}>{typed('SOUNDINGS IN METRES, REDUCED TO LAT', f, t.grid + 4, 4)}</T>
              </g>
              <g transform={`translate(${E + 22} 594) rotate(-90)`}>
                <T x={0} y={0} s={12} c={K} f="mono" ls={2}>{typed('PRINTED IN TWO INKS AND ONE LAMP', f, t.grid + 6, 4)}</T>
              </g>
            </g>
          ) : null}
        </Svg>
        <Svg>
          <Porthole {...ctx} flow={flow} click={ratchet(beat, 0.35, 7.5)} lamp={lamp} />
        </Svg>
        {on ? (
          <>
            {/* her shadow on glass and paper, printed as a screen */}
            <AbsoluteFill style={{WebkitMaskImage: 'radial-gradient(#000 46%, transparent 50%)', maskImage: 'radial-gradient(#000 46%, transparent 50%)', WebkitMaskSize: '8px 8px', maskSize: '8px 8px'}}>
              <LitHero hero="a" view={{...v, x: v.x + 26 / W / v.zoom, y: v.y + 22 / H / v.zoom}} flat={neg ? C.primary : C.ink} opacity={0.9} sway={10} />
            </AbsoluteFill>
            {neg ? (
              <ShaderLayer source={img('hero_a.png')} style={f < t.mid ? 'stencil' : 'blueprint'} fit="contain" view={v} scale={8} palette={f < t.mid ? {ink: C.base, base: C.ink} : {primary: mix(C.ink, C.primary, 0.5)}} />
            ) : (
              <LitHero hero="a" view={v} lamp={1.1 + 0.55 * pulse} reach={0.15 + 0.04 * pulse} lampZ={0.1} keyFrom={[-0.6, -0.8]} keyAmt={0.95} rim={5} shade={0.6} deep={0} grade={0.5} sway={10} swing={[0.014 * Math.sin(f / 30), 0]} cell={5.5} />
            )}
            {/* her portrait, pulled from the other plate on every beat: the full-tone one, then Ben-Day */}
            <AbsoluteFill style={{clipPath: `inset(${PHOTO.y + 2}px ${W - M + 2}px ${H - PHOTO.y - PHOTO.h + CAP - 2}px ${PHOTO.x + 2}px)`, opacity: f >= t.grid + 2 ? 1 : 0}}>
              <AbsoluteFill style={{background: b ? C.primary : mix(C.ink, C.primary, 0.5)}} />
              <ClipFx image="hero_b.png" mode="benday" view={face} cell={5} gain={1.9} gamma={0.8} opacity={b ? 1 : 0} />
              <LitHero hero="b" view={face} lamp={0.75 + 0.5 * pulse} rim={3} cell={4.6} grade={0.75} opacity={b ? 0 : 1} />
            </AbsoluteFill>
          </>
        ) : null}
        <Svg>
          {on ? (
            <g>
              <Header {...ctx} />
              <Radar {...ctx} sweep={ratchet(beat, 2.6, 18)} />
              <Log {...ctx} />
              <Trace {...ctx} travel={ratchet(beat, 3, 0)} />
              <Name {...ctx} />
              <Notes {...ctx} lamp={lamp} helmet={helmet} />
            </g>
          ) : null}
          <Title {...ctx} flow={flow} />
        </Svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
