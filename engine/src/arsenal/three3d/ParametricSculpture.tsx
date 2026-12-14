import React, {useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {hash2, rng} from '../core/random';
import {Ease} from '../core/easing';

// Unit leaf: length 1 along +y (centred), widest at 40%, pointed tip, curling toward +z.
// Folded down a raised spine (crease) and built un-indexed, so each half is its own facet and catches
// the light differently: reads as folded paper / a cast vane instead of a flat sliver.
// Vertex colours run dark at the root to full at the tip, so the body gets a core-to-rim gradient.
const finGeometry = (curl: number, crease: number) => {
  const seg = 14;
  const pos: number[] = [];
  const col: number[] = [];
  const row = (t: number) => {
    const w = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.7)), 0.9) * 0.5 + 0.02 * (1 - t);
    const z = curl * t * t;
    return {l: [-w, t - 0.5, z], c: [0, t - 0.5, z + crease * w], r: [w, t - 0.5, z], k: 0.32 + 0.68 * Math.pow(t, 0.8)};
  };
  const tri = (a: number[], b: number[], c: number[], ka: number, kb: number, kc: number) => {
    pos.push(...a, ...b, ...c);
    col.push(ka, ka, ka, kb, kb, kb, kc, kc, kc);
  };
  for (let i = 0; i < seg; i++) {
    const a = row(i / seg);
    const b = row((i + 1) / seg);
    tri(a.l, a.c, b.l, a.k, a.k, b.k);
    tri(a.c, b.c, b.l, a.k, b.k, b.k);
    tri(a.c, a.r, b.c, a.k, a.k, b.k);
    tri(a.r, b.r, b.c, a.k, b.k, b.k);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
};

export type SculptureForm = 'bloom' | 'knot' | 'gyro' | 'helix' | 'shell';

/**
 * Parametric sculpture: hundreds of flat blades laid on a parametric form. Subject-neutral:
 * pick the form and the blade proportions that suit the film's motif (petals, fins, pages,
 * turbine vanes, feathers...). Everything is a pure function of the props.
 *
 *  open   0..1  how far the form has unfolded (drive with an eased value)
 *  spin   radians of rotation of the whole body (frame-driven)
 *  twist  radians of per-blade twist travelling through the body (frame-driven)
 */
export const ParametricSculpture: React.FC<{
  form?: SculptureForm;
  count?: number;
  open?: number;
  spin?: number;
  twist?: number;
  seed?: number;
  colors: string[]; // palette colours, picked per blade
  blade?: [number, number, number]; // width, length, thickness
  radius?: number;
  position?: [number, number, number];
  rings?: number; // thin orbit rings around the body
  ringColor?: string;
  flat?: boolean; // unlit graphic look
  /** bar = straight box blade; fin = tapered leaf that curls (petals, fins, feathers, pages) */
  shape?: 'bar' | 'fin';
  curl?: number; // how far a fin bends out of its plane, in blade lengths
  crease?: number; // height of a fin's folded spine, in half-widths (0 = flat)
  /** random = colour picked per blade; layer = colours[] run from the core to the rim (a designed body, not confetti) */
  colorMode?: 'random' | 'layer';
  /** 1 = every blade its own size and roll (wild); 0 = strict order (bloom lays its blades as a symmetric corolla) */
  jitter?: number;
  /** matte = Lambert; satin = lit with a soft highlight (give the stage a key and a rim light) */
  finish?: 'matte' | 'satin';
}> = ({form = 'bloom', count = 220, open = 1, spin = 0, twist = 0, seed = 1, colors, blade = [0.16, 1.5, 0.02], radius = 1.6, position = [0, 0, 0], rings = 3, ringColor, flat = false, shape = 'bar', curl = 0.35, crease = 0.45, colorMode = 'random', jitter = 1, finish = 'matte'}) => {
  const fin = useMemo(() => finGeometry(curl, crease), [curl, crease]);
  const jit = Math.max(0, Math.min(1, jitter));
  const ref = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const cols = useMemo(() => colors.map((c) => new THREE.Color(c)), [colors]);
  const o = Ease.quartOut(Math.max(0, Math.min(1, open)));

  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const r = rng(seed);
    const GA = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count;
      const j = r();
      let pos = new THREE.Vector3();
      let dir = new THREE.Vector3(0, 1, 0);
      let roll = 0;
      let basis: THREE.Matrix4 | null = null;
      let grow = 1;
      if (form === 'bloom') {
        // phyllotaxis: layers of blades opening outward like a corolla / turbine
        const a = i * GA;
        const lift = (1 - u) * 1.25 * o + 0.12; // inner blades stand, outer ones lie down
        const rad = radius * Math.sqrt(u) * (0.25 + 0.75 * o);
        pos.set(Math.cos(a) * rad, Math.sin(a) * rad, (1 - u) * 0.9 * (1 - o * 0.4));
        dir.set(Math.cos(a) * Math.cos(lift), Math.sin(a) * Math.cos(lift), Math.sin(lift));
        roll = a + twist * (0.4 + u);
        if (jit < 0.999) {
          // ordered corolla: every blade faces the axis the same way, short at the core, long at the rim
          const side = new THREE.Vector3(0, 0, 1).cross(dir).normalize();
          const nrm = new THREE.Vector3().crossVectors(side, dir).normalize();
          basis = new THREE.Matrix4().makeBasis(side, dir.clone().normalize(), nrm);
          roll = a * jit * 0.05 + twist * (0.25 + 0.5 * u);
          grow = 0.5 + 0.8 * u;
        }
      } else if (form === 'knot') {
        const t = u * Math.PI * 2 * 2;
        const pq = 3 / 2;
        const rr = radius * (0.62 + 0.3 * Math.cos(pq * t) * o);
        pos.set(rr * Math.cos(t), rr * Math.sin(t), radius * 0.42 * Math.sin(pq * t) * o);
        dir.set(-Math.sin(t), Math.cos(t), 0.6 * Math.cos(pq * t)).normalize();
        roll = t * 3 + twist;
      } else if (form === 'gyro') {
        const ring = i % 5;
        const t = u * Math.PI * 2 * 5 + ring;
        const rr = radius * (0.45 + ring * 0.16) * (0.3 + 0.7 * o);
        const tilt = ring * 0.63 + twist * (ring % 2 ? 1 : -1) * 0.5;
        pos.set(rr * Math.cos(t), rr * Math.sin(t) * Math.cos(tilt), rr * Math.sin(t) * Math.sin(tilt));
        dir.set(-Math.sin(t), Math.cos(t) * Math.cos(tilt), Math.cos(t) * Math.sin(tilt));
        roll = twist * 2 + ring;
      } else if (form === 'helix') {
        const t = u * Math.PI * 2 * 6 + twist;
        const y = (u - 0.5) * radius * 3.2 * o;
        pos.set(radius * 0.7 * Math.cos(t), y, radius * 0.7 * Math.sin(t));
        dir.set(Math.cos(t), 0.25, Math.sin(t)).normalize();
        roll = t;
      } else {
        // shell: fibonacci sphere with blades standing off the surface
        const y = 1 - 2 * u;
        const rad = Math.sqrt(1 - y * y);
        const a = i * GA + twist * 0.3;
        const n = new THREE.Vector3(Math.cos(a) * rad, y, Math.sin(a) * rad);
        pos.copy(n).multiplyScalar(radius * (0.35 + 0.65 * o));
        dir.copy(n).lerp(new THREE.Vector3(-n.z, n.y * 0.2, n.x), 0.75 * o).normalize();
        roll = a * 2;
      }
      dummy.position.copy(pos);
      if (basis) dummy.quaternion.setFromRotationMatrix(basis);
      else dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      dummy.rotateY(roll);
      const s = (1 + (0.55 + 0.9 * j - 1) * jit) * grow;
      dummy.scale.set(blade[0] * (1 + (0.6 + r() * 1.4 - 1) * jit) * (0.6 + 0.4 * grow), blade[1] * s * (0.2 + 0.8 * o), 1);
      dummy.translateY(blade[1] * s * 0.3 * o);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      const ci = colorMode === 'layer' ? Math.min(cols.length - 1, Math.floor(Math.pow(u, 0.85) * cols.length)) : Math.floor(hash2(i, seed + 5) * cols.length) % cols.length;
      m.setColorAt(i, cols[ci]);
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });

  return (
    <group position={position} rotation={[0, 0, spin]}>
      <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
        {shape === 'fin' ? <primitive object={fin} attach="geometry" /> : <boxGeometry args={[1, 1, blade[2]]} />}
        {flat ? (
          <meshBasicMaterial side={THREE.DoubleSide} vertexColors={shape === 'fin'} />
        ) : finish === 'satin' ? (
          <meshStandardMaterial side={THREE.DoubleSide} vertexColors={shape === 'fin'} roughness={0.36} metalness={0.12} flatShading />
        ) : (
          <meshLambertMaterial side={THREE.DoubleSide} vertexColors={shape === 'fin'} />
        )}
      </instancedMesh>
      {Array.from({length: rings}).map((_, k) => (
        <mesh key={k} rotation={[0.5 + k * 0.9 + twist * 0.2 * (k % 2 ? 1 : -1), k * 1.3 + spin * 0.3, 0]} scale={0.3 + 0.7 * o}>
          <torusGeometry args={[radius * (1.25 + k * 0.28), 0.012 + k * 0.004, 6, 160]} />
          <meshBasicMaterial color={ringColor ?? colors[0]} />
        </mesh>
      ))}
    </group>
  );
};
