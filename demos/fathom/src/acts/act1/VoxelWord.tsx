// Voxel word for ACT 1. Local variant of the arsenal's SymbolVoxelCloud: the arsenal part builds its
// canvas font as `${size}px ${font}`, so a weight in `font` makes the string invalid and the text
// falls back to 10px sans (a few dozen cells). This one takes weight and family separately.
// Pure function of props; all randomness is hash2. Owned by act-builder #1; relief, contour and light by the director.
//
// The word is a bathymetric model: every cell is a pillar standing on the floor of the shaft, `body` cells tall plus a
// stepped seabed on top, so a camera off the axis sees the walls, hard shadows draw the depth steps across the letters, and
// one isobath (the last colour, laid on as caps so it never tints a wall) runs through the whole word. `raise` is the front of a sound wave: the word lands as flat
// tiles and the pillars shoot up behind the wave. Same inks, same contour, same single key light as the compass rose: use
// inside <Stage3D shadows lights={false}>.
import React, {useEffect, useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {clamp01, Ease, hash2} from '@arsenal';

const value = (x: number, y: number, seed: number) => {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const s = (t: number) => t * t * (3 - 2 * t);
  const u = s(x - xi);
  const v = s(y - yi);
  const h = (a: number, b: number) => hash2(a * 157 + b * 7919, seed);
  return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
};
const STEPS = 5;
/** Seabed height of a cell, 0..STEPS (continuous; the drawn level is its floor). */
const seabed = (x: number, y: number, seed: number) => clamp01((value(x / 13, y / 11, seed) * 0.7 + value(x / 5.5, y / 5, seed + 5) * 0.3 - 0.14) * 1.4) * STEPS;
const floorLevel = (h: number) => Math.max(0, Math.min(STEPS - 1, Math.floor(h)));

/** `tide` lifts or lowers the whole seabed (in steps); a ripple is a ring of raised ground, r in cells from the word's centre. */
export type Relief = {tide: number; ripples: {r: number; a: number}[]};

const ramp = () => {
  const t = new THREE.DataTexture(new Uint8Array([0, 0, 118, 255, 255]), 5, 1, THREE.RedFormat);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
};
/** Unit box, anchored at its back face (a column grows toward the viewer); sides carry their own flat tint. */
const columnGeometry = (side: string) => {
  const g = new THREE.BoxGeometry(1, 1, 1);
  g.translate(0, 0, 0.5);
  const c = new THREE.Color(side);
  const tint = [c, c, c.clone().lerp(new THREE.Color('#ffffff'), 0.35), c, new THREE.Color('#ffffff'), c]; // +x -x +y -y +z -z
  g.setAttribute('color', new THREE.Float32BufferAttribute(tint.flatMap((k) => [0, 1, 2, 3].flatMap(() => [k.r, k.g, k.b])), 3));
  return g;
};

const sample = (text: string, weight: number, family: string, cols: number, tracking: number) => {
  const c = document.createElement('canvas');
  const fs = 200;
  const font = `${weight} ${fs}px ${family}`;
  const ctx = c.getContext('2d')!;
  ctx.font = font;
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const gap = fs * tracking;
  const w = Math.ceil(widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1)) + 20;
  c.width = w;
  c.height = Math.ceil(fs * 1.5);
  const g = c.getContext('2d')!;
  g.font = font;
  g.textBaseline = 'middle';
  g.fillStyle = '#fff';
  let x = 10;
  chars.forEach((ch, i) => {
    g.fillText(ch, x, c.height / 2);
    x += widths[i] + gap;
  });
  const step = Math.max(2, w / cols);
  const data = g.getImageData(0, 0, c.width, c.height).data;
  const pts: [number, number][] = [];
  let y0 = Infinity;
  let y1 = -Infinity;
  const ny = Math.floor(c.height / step);
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < cols; i++) {
      const px = Math.min(c.width - 1, Math.floor((i + 0.5) * step));
      const py = Math.min(c.height - 1, Math.floor((j + 0.5) * step));
      if (data[(py * c.width + px) * 4 + 3] > 120) {
        pts.push([i - cols / 2 + 0.5, -j]);
        y0 = Math.min(y0, j);
        y1 = Math.max(y1, j);
      }
    }
  const mid = (y0 + y1) / 2; // centre on the ink, not on the em box
  return pts.map(([px, py]) => [px, py + mid] as [number, number]);
};

export const VoxelWord: React.FC<{
  text: string;
  weight?: number;
  family: string;
  cols?: number;
  size?: number; // world width
  body?: number; // pillar height in cells
  raise?: {r: number; soft?: number}; // cells from the centre the wave has reached; undefined = the whole word stands
  tracking?: number; // em
  assemble?: number;
  explode?: number;
  spread?: number;
  colors: string[]; // depth tints, deep -> shallow; the last colour is the isobath
  ink: string; // contour
  side: string; // tint of the column walls
  shade: string; // what the key light does not reach
  relief?: Relief;
  rise?: number; // height of one seabed step in cells. Thin strokes break apart above ~0.8: tall steps shift in perspective and shade half a stem
  terrace?: number; // size of the seabed forms in cells, as a factor (1 = busy, 1.6 = broad and calm)
  seed?: number;
  rotation?: [number, number, number];
  position?: [number, number, number];
}> = ({text, weight = 400, family, cols = 110, size = 10, body = 12, raise, tracking = 0, assemble = 1, explode = 0, spread = 13, colors, ink, side, shade, relief = {tide: 0, ripples: []}, rise = 0.7, terrace = 1.6, seed = 1, rotation = [0, 0, 0], position = [0, 0, 0]}) => {
  const pts = useMemo(() => sample(text, weight, family, cols, tracking), [text, weight, family, cols, tracking]);
  // seabed under each cell and its four neighbours (the neighbours decide where the isobath runs)
  const ground = useMemo(() => pts.map(([x, y]) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([i, j]) => seabed((x + i) / terrace, (y + j) / terrace, seed))), [pts, seed, terrace]);
  const n = pts.length;
  const ref = useRef<THREE.InstancedMesh>(null);
  const hull = useRef<THREE.InstancedMesh>(null);
  const caps = useRef<THREE.InstancedMesh>(null);
  const key = useRef<THREE.DirectionalLight>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const cs = useMemo(() => colors.map((c) => new THREE.Color(c)), [colors]);
  const geo = useMemo(() => columnGeometry(side), [side]);
  const tone = useMemo(ramp, []);
  useEffect(
    () => () => {
      geo.dispose();
      tone.dispose();
    },
    [geo, tone],
  );
  const cell = size / cols;
  const reach = size * 0.62;
  useLayoutEffect(() => {
    const cam = key.current?.shadow.camera as THREE.OrthographicCamera | undefined;
    if (!cam) return;
    Object.assign(cam, {left: -reach, right: reach, top: reach * 0.7, bottom: -reach * 0.7, near: 0.5, far: 40});
    cam.updateProjectionMatrix();
  }, [reach]);
  useLayoutEffect(() => {
    const m = ref.current;
    const o = hull.current;
    const q = caps.current;
    if (!m || !o || !q) return;
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i];
      const h1 = hash2(i, seed);
      const h2 = hash2(i, seed + 1);
      const h3 = hash2(i, seed + 2);
      const a = Ease.expoOut(Math.max(0, Math.min(1, (assemble - h1 * 0.55) / 0.45)));
      const e = Ease.expoIn(Math.max(0, Math.min(1, (explode - h2 * 0.4) / 0.6)));
      const sx = (h1 - 0.5) * spread * 2;
      const sy = (h2 - 0.5) * spread * 1.2;
      const sz = (h3 - 0.5) * spread * 2 + 4;
      const tx = x * cell;
      const ty = y * cell;
      const dist = Math.hypot(x, y);
      const lift = relief.tide + relief.ripples.reduce((t, w) => t + w.a * Math.exp(-Math.pow((dist - w.r) / (3 * terrace), 2)), 0);
      const lv = floorLevel(ground[i][0] + lift);
      // a pillar rises once its cell has landed and the wave has passed it, with a small overshoot
      const up = raise ? Ease.backOut(clamp01((raise.r - dist) / (raise.soft ?? 12)), 1.3) : 1;
      const tall = 1 + (body - 1 + lv * rise) * a * (1 - e) * up;
      const tz = -body * cell;
      const out = 1 + e * 5;
      dummy.position.set((sx + (tx - sx) * a) * out, (sy + (ty - sy) * a) * out, sz + (tz - sz) * a + e * (h3 - 0.25) * 16);
      dummy.rotation.set((1 - a) * h1 * 9 + e * h2 * 7, (1 - a) * h2 * 9 + e * h3 * 7, 0);
      const s = cell * 0.94 * (0.5 + 0.5 * a) * (1 - e * 0.5);
      dummy.scale.set(s, s, s * tall);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      // isobath: the cells where the seabed steps from level 2 to 3 carry a cap in the line colour
      const line = lv === 3 && ground[i].some((g) => floorLevel(g + lift) < 3);
      dummy.translateZ(s * tall + cell * 0.03);
      dummy.scale.set(line ? s : 0, line ? s : 0, 1);
      dummy.updateMatrix();
      q.setMatrixAt(i, dummy.matrix);
      dummy.translateZ(-s * tall - cell * 0.03);
      // the contour hull: one line width wider on every side, whatever the column's height
      const w = cell * 0.26 * (0.3 + 0.7 * a);
      dummy.translateZ(-w);
      dummy.scale.set(s + 2 * w, s + 2 * w, s * tall + w);
      dummy.updateMatrix();
      o.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, cs[Math.min(cs.length - 2, Math.round((lv / (STEPS - 1)) * (cs.length - 2)))]);
    }
    for (const im of [m, o, q]) im.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return (
    <>
      <ambientLight intensity={Math.PI * 0.55} color={shade} />
      <directionalLight ref={key} position={[-8, 9, 9.5]} intensity={Math.PI * 0.88} color="#ffffff" castShadow shadow-mapSize={[4096, 4096]} shadow-bias={-0.0012} shadow-normalBias={0.012} />
      <group position={position} rotation={rotation}>
        <instancedMesh key={`v${n}`} ref={ref} args={[geo, undefined, n]} frustumCulled={false} castShadow receiveShadow>
          <meshToonMaterial vertexColors gradientMap={tone} toneMapped={false} />
        </instancedMesh>
        <instancedMesh key={`h${n}`} ref={hull} args={[geo, undefined, n]} frustumCulled={false}>
          <meshBasicMaterial color={ink} side={THREE.BackSide} toneMapped={false} />
        </instancedMesh>
        <instancedMesh key={`c${n}`} ref={caps} args={[undefined, undefined, n]} frustumCulled={false} receiveShadow>
          <planeGeometry args={[1, 1]} />
          <meshToonMaterial color={colors[colors.length - 1]} gradientMap={tone} toneMapped={false} />
        </instancedMesh>
      </group>
    </>
  );
};
