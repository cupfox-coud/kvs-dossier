// FATHOM · ACT 2 · one clock. Every event is a beat / half-beat of the sheet (act-local frames), and one depth
// curve drives everything that falls: the numerals, the rising symbols, the streaks, the rulers.
import {BeatState, Ease, clamp01, cutsBetween, speedRamp, timeRamp} from '@arsenal';

export type T2 = {
  jump: number; //   beat 1   lens jump onto the helmet
  column: number; // beat 2   the frame re-composes: one water column on chart paper; fastest fall
  flip: number; //   beat 3   positive -> negative
  frag: number; //   bar      five strips
  reflow: number; // beat 5   the strips change width and print
  b: number; //      beat 6   2B: the strips roll over into the sandwich
  ping: number; //   beat 7   the lantern pings
  scan: number; //   bar      the blueprint band lands on the helmet
  steps: number[]; // half-beats on which the band steps down the suit
  dive: number; //   beat 10  the camera falls into the visor
  c: number; //      beat 11  2C: the slit opens on closed eyes
  open: number; //   bar      the eyes open
  split: number; //  beat 13  the frame shears in two
  line: number; //   beat 14  only a line is left
  end: number;
};

export const makeClock = (beat: BeatState, from: number, duration: number): T2 => {
  const b0 = Math.max(0, beat.sheet.beats.findIndex((b) => b.f >= from));
  const bt = (n: number) => beat.beatFrame(b0 + n) - from;
  const steps = cutsBetween(beat.sheet, from + bt(8), from + bt(10) + 1, 0.5).map((x) => x - from);
  return {jump: bt(1), column: bt(2), flip: bt(3), frag: bt(4), reflow: bt(5), b: bt(6), ping: bt(7), scan: bt(8), steps, dive: bt(10), c: bt(11), open: bt(12), split: bt(13), line: bt(14), end: duration};
};

/** Depth in metres: ACT 1 hands over at 1 086 m, the bottom (10 994 m) is reached exactly when the eyes open. */
export const depthAt = (f: number, t: T2) =>
  1086 +
  5126 * timeRamp(f / t.b, t.column / t.b, 1.7) +
  3900 * speedRamp((f - t.b) / (t.c - t.b), {hit: 0.25, drift: 0.45}) +
  882 * Ease.quartOut(clamp01((f - t.c) / (t.open - t.c)));

/** Fall speed 0..1 (1 = the peak on beat 2). */
export const speedAt = (f: number, t: T2) => clamp01((depthAt(f + 0.5, t) - depthAt(f - 0.5, t)) / 105);

/** ACT 1 reads 110 bar at 1 086 m, the film's bottom reads 1 086 bar at 10 994 m: one curve through both. */
export const barAt = (d: number) => 1.013 + d * (0.1007 - 0.002011 * clamp01((d - 1086) / 9908));

/** 10994 -> "10 994" */
export const metres = (d: number) => {
  const s = String(Math.floor(d));
  return s.length > 3 ? `${s.slice(0, -3)} ${s.slice(-3)}` : s;
};

/** Source frame of clip_descent for the natural picture: a lurch, then slow - fast (peak on beat 2) - slow. */
export const fallSrc = (f: number, t: T2) => 8 * Ease.quartOut(clamp01(f / t.frag)) + 26 * timeRamp(f / t.frag, t.column / t.frag, 2.4);

/** Impact envelope: 1 on each hit, fast exponential settle. */
export const env = (f: number, hits: number[], decay = 0.45) => hits.reduce((v, h) => (f >= h ? Math.max(v, Math.exp(-decay * (f - h))) : v), 0);
