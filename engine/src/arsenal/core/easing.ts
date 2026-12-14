// Extreme easing library. IRON LAW: no linear motion anywhere. Every position/scale/rotation
// goes through one of these curves. `tween()` refuses to run without an easing function.
export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export type EaseFn = (t: number) => number;

export const Ease = {
  expoOut: (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  expoIn: (t: number) => (t <= 0 ? 0 : Math.pow(2, 10 * t - 10)),
  expoInOut: (t: number) =>
    t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2,
  quartOut: (t: number) => 1 - Math.pow(1 - t, 4),
  quartIn: (t: number) => t * t * t * t,
  quartInOut: (t: number) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2),
  quintOut: (t: number) => 1 - Math.pow(1 - t, 5),
  circOut: (t: number) => Math.sqrt(1 - Math.pow(t - 1, 2)),
  backOut: (t: number, s = 1.70158) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2),
  // Anticipation then whip: for throw-ins and slams.
  backIn: (t: number, s = 1.70158) => (s + 1) * t * t * t - s * t * t,
} satisfies Record<string, (t: number, s?: number) => number>;

/** Analytic damped spring, 0 -> 1. damping 0.55 = bouncy, 0.85 = high damping (default), 1 = critical. */
export const spring = (t: number, opts: {damping?: number; freq?: number} = {}) => {
  const z = Math.min(0.999, opts.damping ?? 0.85);
  const w = (opts.freq ?? 3.2) * Math.PI * 2;
  if (t <= 0) return 0;
  const wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
};

/** Progress 0..1 of `frame` inside [start, start+dur], eased. */
export const prog = (frame: number, start: number, dur: number, ease: EaseFn = Ease.expoOut) =>
  ease(clamp01((frame - start) / Math.max(1, dur)));

/** Eased value between from and to. The easing argument is mandatory on purpose. */
export const tween = (frame: number, start: number, dur: number, from: number, to: number, ease: EaseFn) =>
  lerp(from, to, prog(frame, start, dur, ease));

/**
 * Speed ramp with micro-drift: the move covers (1 - drift) of the distance inside the first `hit`
 * share of the time on an expo curve, then keeps creeping for the rest. This is the "slam, then
 * never quite stop" motion that keeps a held frame alive.
 */
export const speedRamp = (p: number, opts: {hit?: number; drift?: number} = {}) => {
  const hit = opts.hit ?? 0.22;
  const drift = opts.drift ?? 0.1;
  const t = clamp01(p);
  if (t < hit) return (1 - drift) * Ease.expoOut(t / hit);
  const u = (t - hit) / (1 - hit);
  return 1 - drift + drift * (1 - Math.pow(1 - u, 1.6));
};

/** Slow-fast-slow time remap for video clips / camera travel (returns remapped 0..1). */
export const timeRamp = (p: number, punch = 0.5, sharp = 6) => {
  const t = clamp01(p);
  const s = (x: number) => 1 / (1 + Math.exp(-sharp * (x - punch) * 4));
  return (s(t) - s(0)) / (s(1) - s(0));
};

/** Stagger helper: eased progress of item i. */
export const stagger = (frame: number, i: number, start: number, each: number, dur: number, ease: EaseFn = Ease.expoOut) =>
  prog(frame, start + i * each, dur, ease);

/** Stepped value that holds for `hold` frames (on twos/threes look for flash-cut jitter). */
export const stepped = (frame: number, hold = 2) => Math.floor(frame / hold) * hold;
