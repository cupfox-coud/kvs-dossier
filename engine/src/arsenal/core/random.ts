// Deterministic randomness. IRON LAW: never Math.random(), never Date.now().
export const hash = (n: number) => {
  let x = (n | 0) + 0x6d2b79f5;
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
export const hash2 = (a: number, b: number) => hash(Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663));
export const strSeed = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
/** Seeded generator: const r = rng(7); r() -> [0,1) */
export const rng = (seed: number) => {
  let i = 0;
  const s = seed | 0;
  return () => hash(Math.imul(s + 1, 2654435761) + i++);
};
export const range = (r: () => number, a: number, b: number) => a + (b - a) * r();
export const pick = <T,>(r: () => number, arr: readonly T[]) => arr[Math.floor(r() * arr.length) % arr.length];

/** Smooth 1D value noise in [-1,1]; t in any unit. Deterministic replacement for "wiggle". */
export const noise1 = (t: number, seed = 0) => {
  const i = Math.floor(t);
  const f = t - i;
  const u = f * f * f * (f * (f * 6 - 15) + 10);
  const a = hash2(i, seed) * 2 - 1;
  const b = hash2(i + 1, seed) * 2 - 1;
  return a + (b - a) * u;
};
/** Two octaves, good for camera micro-drift. */
export const drift1 = (t: number, seed = 0) => noise1(t, seed) * 0.7 + noise1(t * 2.3 + 11.1, seed + 17) * 0.3;
