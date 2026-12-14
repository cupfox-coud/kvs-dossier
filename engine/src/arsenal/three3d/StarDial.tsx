import React, {useEffect, useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {clamp01, lerp} from '../core/easing';
import {mix} from '../core/theme';
import {celRamp, vanePrint} from './VaneArray';

/**
 * StarDial: a drawn instrument. Orders of folded, two-tone points (a compass rose, a badge star, a clock's hands) stacked
 * over a printed dial, round a raised hub with a lamp. The hierarchy is in the lengths: the first order must be clearly
 * longer than the second, the second than the third, or the body turns into a flower.
 * Same hand as VaneArray: ink contour, flat cel tones, one hard key light, real shadows, engraved faces.
 * Use inside <Stage3D shadows lights={false}>; it brings its own light rig. Pure function of its props.
 *
 * The mechanism: every point swings out from under the order above it. `open` runs 0 (folded away) .. 1 (on its bearing)
 * and may overshoot, so give each order its own beat with Ease.backOut: 4, 8, 16, 32 points.
 */
export type StarOrder = {
  n: number; // points in this order
  turn?: number; // bearing of the first point, degrees clockwise from the top
  len: number; // radius of the tips
  wid: number; // width at the shoulder
  shoulder: number; // radius of the shoulder (where the point is widest)
  crease: number; // height of the ridge
  z: number; // height above the dial
  light: string; // the half clockwise of the ridge
  dark: string; // the other half, hatched
  open?: number;
  /** degrees a point travels from its folded place: one number for all, or one per point */
  fold?: number | number[];
};

export type StarDialProps = {
  orders: StarOrder[]; // longest first
  ink: string;
  accent: string; // lamp
  shade: string; // tint of everything the key light does not reach
  paper: string; // ticks, numerals, letters
  dial?: {r: number; color: string; turn?: number; scale?: number; numerals?: boolean};
  hub?: {r: number; h: number; color: string};
  lamp?: number; // 0..1
  letters?: string[]; // one per point of the first order, set beyond its tip
  letterSize?: number;
  letterFont?: string;
  numeralFont?: string;
  spin?: number; // degrees, the whole instrument
  line?: number; // contour width, world units
  keyLight?: [number, number, number];
  seed?: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
};

const RAD = Math.PI / 180;
type P2 = [number, number];

/** One point: a four-facet kite from the centre to the tip, ridge raised, each half its own ink; plus a contour with a skirt. */
const pointGeometry = (o: Pick<StarOrder, 'len' | 'wid' | 'shoulder' | 'crease' | 'light' | 'dark'>, line: number) => {
  const hw = o.wid / 2;
  const O: number[] = [0, 0, 0];
  const L = [-hw, o.shoulder, 0];
  const R = [hw, o.shoulder, 0];
  const S = [0, o.shoulder, o.crease];
  const T = [0, o.len, 0];
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const A = new THREE.Color(o.light);
  const B = new THREE.Color(o.dark);
  const tri = (a: number[], b: number[], c: number[], k: THREE.Color) => {
    for (const p of [a, b, c]) {
      pos.push(...p);
      uv.push(0.5 + p[0] / o.wid, p[1] / o.len);
      col.push(k.r, k.g, k.b);
    }
  };
  tri(O, S, L, B);
  tri(L, S, T, B);
  tri(O, R, S, A);
  tri(R, T, S, A);
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  body.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  body.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  body.computeVertexNormals();

  // the outline, offset in its own plane (miter capped so the tip stays a tip), then a skirt: the plate has a thickness
  const loop: P2[] = [[0, 0], [hw, o.shoulder], [0, o.len], [-hw, o.shoulder]];
  const n = loop.length;
  const normals = loop.map((p, i) => {
    const q = loop[(i + 1) % n];
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [(q[1] - p[1]) / d, -(q[0] - p[0]) / d] as P2;
  });
  const off = loop.map((p, i) => {
    const a = normals[(i + n - 1) % n];
    const b = normals[i];
    const k = Math.min(6, 1 / Math.max(0.12, 1 + a[0] * b[0] + a[1] * b[1])) * line;
    return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k] as P2;
  });
  const e: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => e.push(...a, ...b, ...c, ...a, ...c, ...d);
  const t = -Math.max(0.03, o.crease * 0.28);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    quad([...loop[i], 0], [...off[i], 0], [...off[j], 0], [...loop[j], 0]);
    quad([...off[i], 0], [...off[i], t], [...off[j], t], [...off[j], 0]);
  }
  const edge = new THREE.BufferGeometry();
  edge.setAttribute('position', new THREE.Float32BufferAttribute(e, 3));
  return {body, edge};
};

/** The printed dial: polar halftone round the hub, a graticule of alternating bars, degree ticks, bearings. */
const dialPrint = (plate: string, ink: string, paper: string, font: string, numerals: boolean, skip: number[]) => {
  const S = 3072;
  const R = S / 2;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.translate(R, R);
  g.fillStyle = plate;
  g.beginPath();
  g.arc(0, 0, R, 0, 7);
  g.fill();
  // halftone, closing up toward the hub
  g.fillStyle = ink;
  const pitch = 0.0225 * R;
  for (let i = 0; i < 24; i++) {
    const rho = 0.2 * R + i * pitch * 0.92;
    const k = Math.pow(clamp01(1 - i / 24), 1.1);
    const m = Math.floor((Math.PI * 2 * rho) / pitch);
    for (let j = 0; j < m; j++) {
      const a = ((j + (i % 2) * 0.5) / m) * Math.PI * 2;
      g.beginPath();
      g.arc(Math.cos(a) * rho, Math.sin(a) * rho, pitch * 0.62 * k, 0, 7);
      g.fill();
    }
  }
  const ring = (r: number, w: number, o = 1) => {
    g.globalAlpha = o;
    g.strokeStyle = paper;
    g.lineWidth = w * R;
    g.beginPath();
    g.arc(0, 0, r * R, 0, 7);
    g.stroke();
    g.globalAlpha = 1;
  };
  // graticule: ten-degree bars, every other one filled
  ring(0.735, 0.0028, 0.9);
  ring(0.762, 0.0028, 0.9);
  g.strokeStyle = paper;
  g.lineWidth = 0.0265 * R;
  for (let i = 0; i < 36; i += 2) {
    g.beginPath();
    g.arc(0, 0, 0.7485 * R, i * 10 * RAD, (i + 1) * 10 * RAD);
    g.stroke();
  }
  ring(0.955, 0.004);
  g.fillStyle = paper;
  for (let a = 0; a < 360; a++) {
    const big = a % 30 === 0;
    const mid = a % 10 === 0;
    const half = a % 5 === 0;
    const w = (big ? 0.0085 : mid ? 0.0055 : 0.003) * R;
    const l = (big ? 0.062 : mid ? 0.045 : half ? 0.03 : 0.018) * R;
    g.save();
    g.rotate(a * RAD);
    g.globalAlpha = big || mid ? 1 : 0.7;
    g.fillRect(-w / 2, -0.955 * R, w, l);
    g.restore();
  }
  if (numerals) {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let a = 0; a < 360; a += 10) {
      if (skip.some((b) => Math.abs(((a - b + 540) % 360) - 180) < 9)) continue;
      const big = a % 30 === 0;
      g.font = `${big ? 700 : 500} ${(big ? 0.052 : 0.034) * R}px ${font}`;
      g.save();
      g.rotate(a * RAD);
      g.globalAlpha = big ? 1 : 0.8;
      g.fillText(String(a).padStart(3, '0'), 0, -0.838 * R);
      g.restore();
    }
  }
  g.globalAlpha = 1;
  ring(0.988, 0.02);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

/** A letter with an ink keyline: it stays legible over any print behind the instrument. */
const letterPrint = (text: string, font: string, color: string, ink: string) => {
  const c = document.createElement('canvas');
  c.width = c.height = 320;
  const g = c.getContext('2d')!;
  g.font = `700 262px ${font}`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const m = g.measureText(text);
  const y = 160 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  g.lineJoin = 'round';
  g.lineWidth = 40;
  g.strokeStyle = ink;
  g.strokeText(text, 160, y);
  g.fillStyle = color;
  g.fillText(text, 160, y);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

const Order: React.FC<{o: StarOrder; ink: string; line: number; map: THREE.Texture; ramp: THREE.Texture}> = ({o, ink, line, map, ramp}) => {
  const geo = useMemo(() => pointGeometry(o, line), [o.len, o.wid, o.shoulder, o.crease, o.light, o.dark, line]);
  useEffect(
    () => () => {
      geo.body.dispose();
      geo.edge.dispose();
    },
    [geo],
  );
  const open = o.open ?? 1;
  return (
    <>
      {Array.from({length: o.n}).map((_, j) => {
        const fold = Array.isArray(o.fold) ? (o.fold[j] ?? 0) : (o.fold ?? 0);
        const b = (o.turn ?? 0) + (j * 360) / o.n - fold * (1 - open);
        return (
          <group key={j} position={[0, 0, o.z]} rotation={[0, 0, -b * RAD]}>
            <mesh geometry={geo.body} castShadow receiveShadow>
              <meshToonMaterial map={map} gradientMap={ramp} vertexColors side={THREE.DoubleSide} toneMapped={false} />
            </mesh>
            <mesh geometry={geo.edge}>
              <meshBasicMaterial color={ink} side={THREE.DoubleSide} toneMapped={false} />
            </mesh>
          </group>
        );
      })}
    </>
  );
};

export const StarDial: React.FC<StarDialProps> = ({
  orders, ink, accent, shade, paper, dial = {r: 1.9, color: '#123'}, hub = {r: 0.42, h: 0.6, color: '#456'}, lamp = 0.6, letters, letterSize = 0.5, letterFont = 'serif', numeralFont = 'monospace',
  spin = 0, line = 0.016, keyLight = [-6, 5, 5.4], seed = 1, position = [0, 0, 0], rotation = [0, 0, 0],
}) => {
  const key = useRef<THREE.DirectionalLight>(null);
  const first = orders[0];
  const skip = Array.from({length: first.n}, (_, j) => (first.turn ?? 0) + (j * 360) / first.n);
  const map = useMemo(() => vanePrint(ink, seed), [ink, seed]);
  const ramp = useMemo(celRamp, []);
  const face = useMemo(() => dialPrint(dial.color, ink, paper, numeralFont, dial.numerals !== false, skip), [dial.color, ink, paper, numeralFont, dial.numerals, skip.join()]);
  const glyphs = useMemo(() => (letters ?? []).map((l) => letterPrint(l, letterFont, paper, ink)), [(letters ?? []).join(), letterFont, paper, ink]);
  useEffect(
    () => () => {
      for (const t of [map, ramp, face, ...glyphs]) t.dispose();
    },
    [map, ramp, face, glyphs],
  );
  const reach = Math.max(first.len, dial.r) + 0.4;
  useLayoutEffect(() => {
    const cam = key.current?.shadow.camera as THREE.OrthographicCamera | undefined;
    if (!cam) return;
    Object.assign(cam, {left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 30});
    cam.updateProjectionMatrix();
  }, [reach]);
  const open0 = first.open ?? 1;
  const dr = dial.r * (dial.scale ?? 1);
  return (
    <group position={position} rotation={rotation}>
      <ambientLight intensity={Math.PI * 0.55} color={shade} />
      <directionalLight ref={key} position={keyLight} intensity={Math.PI * 0.88} color="#ffffff" castShadow shadow-mapSize={[4096, 4096]} shadow-bias={-0.0008} shadow-normalBias={0.012} />
      <group rotation={[0, 0, -spin * RAD]}>
        {/* dial: printed face, ink contour, a skirt so it has an edge from below */}
        <group rotation={[0, 0, -(dial.turn ?? 0) * RAD]}>
          <mesh receiveShadow scale={dial.scale ?? 1}>
            <circleGeometry args={[dial.r, 160]} />
            <meshToonMaterial map={face} gradientMap={ramp} toneMapped={false} />
          </mesh>
        </group>
        <mesh>
          <ringGeometry args={[dr, dr + line * 1.6, 160]} />
          <meshBasicMaterial color={ink} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.07]}>
          <cylinderGeometry args={[dr + line * 1.6, dr + line * 1.6, 0.14, 160, 1, true]} />
          <meshBasicMaterial color={mix(ink, shade, 0.45)} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
        {[...orders].reverse().map((o, i) => ((o.open ?? 1) > 0.002 || o === first ? <Order key={orders.length - i} o={o} ink={ink} line={line} map={map} ramp={ramp} /> : null))}
        {/* the letters ride on the first order, just beyond the tips */}
        {glyphs.map((t, j) => {
          const fold = Array.isArray(first.fold) ? (first.fold[j] ?? 0) : (first.fold ?? 0);
          const b = (first.turn ?? 0) + (j * 360) / first.n - fold * (1 - open0);
          const s = fold === 0 ? 1 : clamp01((open0 - 0.45) / 0.35);
          if (s <= 0.01) return null;
          return (
            <group key={j} rotation={[0, 0, -b * RAD]} position={[0, 0, first.z]}>
              <mesh position={[0, first.len + letterSize * 0.56, 0]} scale={letterSize * 1.22 * s}>
                <planeGeometry args={[1, 1]} />
                <meshBasicMaterial map={t} transparent depthWrite={false} toneMapped={false} />
              </mesh>
            </group>
          );
        })}
        {/* hub: a turned drum, a graduated collar, the lamp in its seat */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, hub.h / 2]} castShadow>
          <cylinderGeometry args={[hub.r, hub.r * 1.1, hub.h, 72, 1, true]} />
          <meshToonMaterial color={hub.color} gradientMap={ramp} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
        <group position={[0, 0, hub.h]}>
          {(
            [
              [0, 0.7, ink, 0],
              [0.7, 0.74, paper, 0],
              [0.74, 0.96, hub.color, 0],
              [0.96, 1.03, paper, 0],
              [1.03, 1.09, ink, 0],
              // the lamp is always pure accent (a dimmed lime turns olive): power shows as size and as the number of lit rings
              [0, 0.2 + 0.14 * clamp01(lamp), accent, 0.004],
              [0.42, 0.48, lamp > 0.45 ? accent : hub.color, 0.004],
              [0.57, 0.6, lamp > 0.75 ? accent : hub.color, 0.004],
            ] as [number, number, string, number][]
          ).map(([a, b, c, z], i) => (
            <mesh key={i} position={[0, 0, z]}>
              <ringGeometry args={[a * hub.r, b * hub.r, 96]} />
              <meshBasicMaterial color={c} side={THREE.DoubleSide} toneMapped={false} />
            </mesh>
          ))}
          {Array.from({length: 24}).map((_, i) => (
            <group key={`t${i}`} rotation={[0, 0, -i * 15 * RAD]}>
              <mesh position={[0, hub.r * 0.85, 0.005]}>
                <planeGeometry args={[hub.r * (i % 6 === 0 ? 0.05 : 0.024), hub.r * 0.22]} />
                <meshBasicMaterial color={paper} toneMapped={false} />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
};

/** Compass preset: 4, 4, 8 and 16 points, each order folded under the one above. `open` = one value per order. */
export const compassOrders = (c: {paper: string; primary: string; ink: string}, open: [number, number, number, number] = [1, 1, 1, 1], len = 2.7): StarOrder[] => [
  {n: 4, turn: 0, len, wid: 0.78, shoulder: 0.64, crease: 0.2, z: 0.34, light: c.paper, dark: mix(c.primary, c.ink, 0.2), open: open[0], fold: [0, 90, 180, -90]},
  {n: 4, turn: 45, len: len * 0.77, wid: 0.62, shoulder: 0.78, crease: 0.15, z: 0.2, light: mix(c.primary, c.paper, 0.1), dark: mix(c.primary, c.ink, 0.62), open: open[1], fold: 45},
  {n: 8, turn: 22.5, len: len * 0.6, wid: 0.36, shoulder: 0.86, crease: 0.09, z: 0.11, light: mix(c.paper, c.primary, 0.42), dark: mix(c.primary, c.ink, 0.45), open: open[2], fold: 22.5},
  {n: 16, turn: 11.25, len: len * 0.5, wid: 0.2, shoulder: 0.94, crease: 0.05, z: 0.04, light: mix(c.primary, c.ink, 0.12), dark: mix(c.primary, c.ink, 0.72), open: open[3], fold: 11.25},
];

/** Pulse helper for `lamp`: 1 on the hit, long exponential tail, never below `floor`. */
export const lampPulse = (f: number, hits: number[], decay = 0.06, floor = 0.3) => lerp(floor, 1, hits.reduce((m, h) => (f >= h ? Math.max(m, Math.exp(-decay * (f - h))) : m), 0));
