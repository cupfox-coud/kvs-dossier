import React, {createContext, useContext, useMemo} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {clamp01, Ease, speedRamp} from './easing';

/** Shape written by tools/beat_analyzer.py. Frames (`f`) are absolute composition frames. */
export type BeatSheet = {
  version: number;
  source: string;
  duration: number;
  fps: number;
  bpm: number;
  beats: {t: number; f: number; bar: number; beat: number; strength: number}[];
  bars: {t: number; f: number; index: number}[];
  onsets: {t: number; f: number; strength: number; band: 'low' | 'mid' | 'high'}[];
  energy: {hop: number; values: number[]};
  vacuums: {t0: number; t1: number; f0: number; f1: number}[];
  drops: {t: number; f: number; strength: number}[];
  sections: {name: string; t0: number; t1: number; f0: number; f1: number; energy: number}[];
};

export type BeatState = {
  /** Absolute composition frame (stable inside <Sequence>). */
  frame: number;
  sheet: BeatSheet;
  beat: number; // index of the last beat hit, -1 before the first
  beatPhase: number; // 0..1 inside the current beat
  bar: number;
  barPhase: number;
  /** 1 on the beat, exponential fall-off after. Use for scale punches, glow, bar breathing. */
  pulse: number;
  /** Same, for low-band onsets only (kick). */
  kick: number;
  /** Same, for high-band onsets (hats, snaps): micro flicker. */
  tick: number;
  /** 1 at a drop, slow fall-off (about a bar). */
  dropPulse: number;
  framesSinceDrop: number; // Infinity if none yet
  inVacuum: boolean;
  /** Smoothed loudness 0..1. */
  energy: number;
  /** Absolute frame of beat n (extrapolated outside the sheet). */
  beatFrame: (n: number) => number;
  barFrame: (n: number) => number;
};

const SheetCtx = createContext<{sheet: BeatSheet; frame: number} | null>(null);

/** Put once at the root of the film, outside every <Sequence>. */
export const BeatProvider: React.FC<{sheet: BeatSheet; children: React.ReactNode}> = ({sheet, children}) => {
  const frame = useCurrentFrame();
  const v = useMemo(() => ({sheet, frame}), [sheet, frame]);
  return <SheetCtx.Provider value={v}>{children}</SheetCtx.Provider>;
};
export const useBeatContext = () => useContext(SheetCtx);
export const BeatBridge = SheetCtx.Provider;

const lastIndex = (frames: number[], f: number) => {
  let lo = 0;
  let hi = frames.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1;
    if (frames[m] <= f) {
      ans = m;
      lo = m + 1;
    } else hi = m - 1;
  }
  return ans;
};

const cache = new WeakMap<BeatSheet, {beats: number[]; bars: number[]; low: number[]; high: number[]; drops: number[]}>();
const indexOf = (s: BeatSheet) => {
  let c = cache.get(s);
  if (!c) {
    c = {
      beats: s.beats.map((b) => b.f),
      bars: s.bars.map((b) => b.f),
      low: s.onsets.filter((o) => o.band === 'low').map((o) => o.f),
      high: s.onsets.filter((o) => o.band === 'high').map((o) => o.f),
      drops: s.drops.map((d) => d.f),
    };
    cache.set(s, c);
  }
  return c;
};

/** Pure function: beat state at an absolute frame. Usable outside React (planning, tests). */
export const beatStateAt = (sheet: BeatSheet, frame: number, decay = 0.28): BeatState => {
  const ix = indexOf(sheet);
  const fpb = (60 / sheet.bpm) * sheet.fps;
  const first = ix.beats[0] ?? 0;
  const beatFrame = (n: number) => (n >= 0 && n < ix.beats.length ? ix.beats[n] : Math.round(first + n * fpb));
  const barFrame = (n: number) => (n >= 0 && n < ix.bars.length ? ix.bars[n] : Math.round((ix.bars[0] ?? first) + n * fpb * 4));
  const bi = lastIndex(ix.beats, frame);
  const b0 = bi >= 0 ? ix.beats[bi] : first - fpb;
  const b1 = bi + 1 < ix.beats.length ? ix.beats[bi + 1] : b0 + fpb;
  const ri = lastIndex(ix.bars, frame);
  const r0 = ri >= 0 ? ix.bars[ri] : (ix.bars[0] ?? 0) - fpb * 4;
  const r1 = ri + 1 < ix.bars.length ? ix.bars[ri + 1] : r0 + fpb * 4;
  const fall = (frames: number[]) => {
    const i = lastIndex(frames, frame);
    return i < 0 ? 0 : Math.exp(-decay * (frame - frames[i]));
  };
  const di = lastIndex(ix.drops, frame);
  const sinceDrop = di < 0 ? Infinity : frame - ix.drops[di];
  const e = sheet.energy;
  const ei = Math.min(e.values.length - 1, Math.max(0, Math.round(frame / sheet.fps / e.hop)));
  return {
    frame,
    sheet,
    beat: bi,
    beatPhase: Math.min(1, Math.max(0, (frame - b0) / Math.max(1, b1 - b0))),
    bar: ri,
    barPhase: Math.min(1, Math.max(0, (frame - r0) / Math.max(1, r1 - r0))),
    pulse: bi < 0 ? 0 : Math.exp(-decay * (frame - b0)),
    kick: fall(ix.low),
    tick: fall(ix.high),
    dropPulse: sinceDrop === Infinity ? 0 : Math.exp(-0.035 * sinceDrop),
    framesSinceDrop: sinceDrop,
    inVacuum: sheet.vacuums.some((v) => frame >= v.f0 && frame < v.f1),
    energy: e.values[ei] ?? 0,
    beatFrame,
    barFrame,
  };
};

/**
 * Turning things without constant speed: moves `rate` per frame on average, but every beat slams forward and then
 * creeps; `notch` is added per beat as a click that overshoots and settles. Use it for rings, reels, conveyors.
 */
export const ratchet = (b: BeatState, rate: number, notch = 0) => {
  if (b.beat < 0) return b.frame * rate;
  const f0 = b.beatFrame(b.beat);
  const len = b.beatFrame(b.beat + 1) - f0;
  const travel = rate * (f0 + len * speedRamp(b.beatPhase, {hit: 0.45, drift: 0.28}));
  return travel + notch * (b.beat - 1 + Ease.backOut(clamp01((b.frame - f0) / 8)));
};

/** Beat hook. Driven only by the Remotion frame, never by a clock. */
export const useBeat = (decay = 0.28): BeatState => {
  const ctx = useContext(SheetCtx);
  const local = useCurrentFrame();
  const {fps} = useVideoConfig();
  return useMemo(() => {
    if (ctx) return beatStateAt(ctx.sheet, ctx.frame, decay);
    return beatStateAt(gridSheet(120, fps, 600), local, decay); // fallback grid so parts preview alone
  }, [ctx, local, fps, decay]);
};

/** Synthetic sheet on a plain BPM grid (for previews and for films cut before the music exists). */
export const gridSheet = (() => {
  const memo = new Map<string, BeatSheet>();
  return (bpm: number, fps: number, frames: number, offsetFrames = 0): BeatSheet => {
    const key = `${bpm}|${fps}|${frames}|${offsetFrames}`;
    const hit = memo.get(key);
    if (hit) return hit;
    const fpb = (60 / bpm) * fps;
    const beats: BeatSheet['beats'] = [];
    const bars: BeatSheet['bars'] = [];
    for (let n = 0; offsetFrames + n * fpb < frames; n++) {
      const f = Math.round(offsetFrames + n * fpb);
      beats.push({t: f / fps, f, bar: Math.floor(n / 4), beat: n % 4, strength: n % 4 === 0 ? 1 : 0.6});
      if (n % 4 === 0) bars.push({t: f / fps, f, index: n / 4});
    }
    const sheet: BeatSheet = {
      version: 1, source: 'grid', duration: frames / fps, fps, bpm, beats, bars,
      onsets: beats.map((b) => ({t: b.t, f: b.f, strength: b.strength, band: 'low' as const})),
      energy: {hop: 0.1, values: [0.6]}, vacuums: [], drops: [], sections: [],
    };
    memo.set(key, sheet);
    return sheet;
  };
})();

/** Frames of every beat inside [f0, f1): the cut list for flash cutters. `every` = 0.5 gives eighth notes. */
export const cutsBetween = (sheet: BeatSheet, f0: number, f1: number, every = 1) => {
  const out: number[] = [];
  const bs = sheet.beats.map((b) => b.f);
  for (let i = 0; i < bs.length; i++) {
    const a = bs[i];
    const b = bs[i + 1] ?? a + (60 / sheet.bpm) * sheet.fps;
    if (every >= 1) {
      if (i % Math.round(every) === 0 && a >= f0 && a < f1) out.push(a);
    } else {
      const n = Math.round(1 / every);
      for (let k = 0; k < n; k++) {
        const f = Math.round(a + ((b - a) * k) / n);
        if (f >= f0 && f < f1) out.push(f);
      }
    }
  }
  return out;
};
