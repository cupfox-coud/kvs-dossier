// FATHOM · ACT 2 · registration. Key points of the two TK66 clips, measured picture by picture (window of the
// lantern, visor circle, irises), plus the maths between a point of the clip and a point of the frame,
// so tags, lenses and pings sit exactly on the picture under any crop.
export const W = 1920;
export const H = 1080;
export type Pt = [number, number];
/** The `view` prop of <ShaderLayer> (fractions of the frame, radians). */
export type View = {x: number; y: number; zoom: number; rot: number};

/** clip_descent: the face is gone after ~48, the picture goes dark after ~55. Never read past this frame. */
export const DESCENT_LAST = 56;

// The clip is drawn on twos: each picture is held 2-3 frames (12 pictures a second), and <Freeze frame={n}> shows
// picture `unit(n)`. One row per picture, values in px of the 1920x1080 clip, so a tag or lens sits exactly on it.
const LANTERN: Pt[] = [
  [1241, 744], [1259, 755], [1275, 765], [1295, 772], [1310, 781], [1332, 787], [1353, 803], [1365, 832], [1367, 882], [1366, 941], [1359, 991], [1344, 1031],
  [1312, 1026], [1287, 992], [1284, 940], [1286, 878], [1288, 841], [1290, 797], [1301, 756], [1312, 715], [1325, 665], [1339, 610], [1357, 555],
];
// x, y, radius of the visor
const HELMET: [number, number, number][] = [
  [1022, 626, 77], [1026, 642, 80], [1032, 660, 80], [1036, 686, 81], [1040, 710, 86], [1046, 732, 88], [1048, 744, 91], [1054, 754, 91], [1054, 760, 92], [1058, 768, 96], [1062, 776, 97], [1062, 780, 102],
  [1062, 798, 105], [1064, 816, 104], [1062, 836, 105], [1062, 846, 107], [1060, 856, 108], [1056, 858, 112], [1054, 860, 110], [1050, 852, 113], [1050, 844, 113], [1048, 836, 112], [1048, 826, 110],
];
const unit = (src: number) => Math.max(0, Math.min(LANTERN.length - 1, Math.floor((Math.round(src) + 1) / 2.5)));

/** Exact position in the picture shown at `src`: for lenses, tags, pings. */
export const lanternAt = (src: number): Pt => LANTERN[unit(src)];
export const helmetAt = (src: number) => {
  const [x, y, r] = HELMET[unit(src)];
  return {p: [x, y] as Pt, r};
};

/** Smoothed path of the same points: for the virtual camera, so the frame glides while the drawing steps on twos. */
const glide = (a: number[][], src: number): Pt => {
  const u = src / 2.5;
  let x = 0;
  let y = 0;
  let ws = 0;
  for (let k = -4; k <= 4; k++) {
    const i = Math.round(u) + k;
    const row = a[Math.max(0, Math.min(a.length - 1, i))];
    const w = Math.exp(-((i - u) * (i - u)) / 1.7);
    ws += w;
    x += row[0] * w;
    y += row[1] * w;
  }
  return [x / ws, y / ws];
};
export const lanternGlide = (src: number): Pt => glide(LANTERN, src);
export const helmetGlide = (src: number): Pt => glide(HELMET, src);

// clip_visor: irises hold still within a few px over the 48 frames
export const IRIS_L: Pt = [726, 472];
export const IRIS_R: Pt = [1214, 470];
export const IRIS_R0 = 46;
/** Highest point of the breathing mask in any frame of clip_visor (outline included), at x = 970 +- 60. */
export const MASK_TOP = 556;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/**
 * View that lays source point `S` on frame point `T` at `zoom`. Clamped so the picture still covers the frame,
 * or only the window `span` (x0..x1, fractions of the width) when the picture is seen through a strip.
 */
export const aim = (S: Pt, T: Pt, zoom: number, opts: {span?: [number, number]; rot?: number} = {}): View => {
  const {span = [0, 1], rot = 0} = opts;
  const ra = W / H;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const tx = (T[0] / W - 0.5) * ra;
  const ty = T[1] / H - 0.5;
  const px = (c * tx + s * ty) / zoom / ra;
  const py = (-s * tx + c * ty) / zoom;
  const slack = Math.abs(s) * 0.5;
  const hiX = (span[0] - 0.5) / zoom + 0.5 - slack * 0.4;
  const loX = (span[1] - 0.5) / zoom - 0.5 + slack * 0.4;
  const limY = Math.max(0, 0.5 - 0.5 / zoom - slack);
  return {x: clamp(px - (S[0] / W - 0.5), Math.min(loX, hiX), Math.max(loX, hiX)), y: clamp(py - (S[1] / H - 0.5), -limY, limY), zoom, rot};
};

/** Where a source point lands on the frame under a view. */
export const project = (S: Pt, v: View): Pt => {
  const ra = W / H;
  const px = (S[0] / W - 0.5 + v.x) * ra;
  const py = S[1] / H - 0.5 + v.y;
  const c = Math.cos(v.rot);
  const s = Math.sin(v.rot);
  return [W * (0.5 + (v.zoom * (c * px - s * py)) / ra), H * (0.5 + v.zoom * (s * px + c * py))];
};
