// FATHOM · the slant shared by the x-ray band and the crack of 3D and by the panels of 3E, and the reel that joins them.
import {clamp01, Ease} from '@arsenal';
import {H, W} from './kit';

/** Horizontal run per px of height: about 12 degrees. */
export const SLANT = 0.2126;

/** clip-path of one or more slanted slices. Each pair is [left, right] at mid height, in px. */
export const slice = (...x: number[]) => {
  const s = (SLANT * H) / 2;
  const over = 40; // run past the frame so a moving slice never shows its own end
  const k = SLANT * over;
  let d = '';
  for (let i = 0; i + 1 < x.length; i += 2) {
    const [a, b] = [x[i], x[i + 1]];
    if (b <= a) continue;
    d += `M${(a + s + k).toFixed(1)} ${-over}L${(b + s + k).toFixed(1)} ${-over}L${(b - s - k).toFixed(1)} ${H + over}L${(a - s - k).toFixed(1)} ${H + over}Z`;
  }
  return `path('${d || 'M0 0Z'}')`;
};

// Outer edges of the slanted sheet at mid height: the corners of the frame are covered too.
const X0 = -SLANT * H * 0.5 - 14;
const X1 = W + SLANT * H * 0.5 + 14;
export const SHEET = X1 - X0;
/** Panel edges from shares of the sheet. */
export const edgesAt = (row: number[]) => {
  const out = [X0];
  for (const w of row) out.push(out[out.length - 1] + w * SHEET);
  return out;
};

/** 3D breaks into exactly the columns that 3E arrives in. */
export const FIRST_CUT = [0.27, 0.22, 0.28, 0.23];
export const REEL = edgesAt(FIRST_CUT);
/** Column direction: the old picture leaves up / down, the new one follows from the other side. */
export const REEL_DIR = [-1, 1, -1, 1];
/** One turn of the reel: frame height plus a gutter. */
export const REEL_TURN = H + 40;
/**
 * Travel of column i, g frames from the cut (negative = still in 3D). Cracks open on the beat, creeps, accelerates into
 * the cut, is fastest exactly on it and lands a few frames later. Columns move in two groups (even first, odd right
 * after): every group is one more copy of the 3D stage and the browser only keeps 16 WebGL canvases alive.
 */
export const reel = (g: number, lead: number, i: number) => {
  const x = g - (i % 2) * 1.1;
  if (x < 0) return 26 * Ease.quartOut(clamp01((x + lead + 1) / 5)) + 690 * Ease.expoIn(clamp01((x + lead) / lead));
  return 716 + (REEL_TURN - 716) * Ease.expoOut(clamp01((x + 1) / 5));
};
