import React, {useEffect, useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {Ease, clamp01, lerp} from '../core/easing';
import {rng} from '../core/random';

/**
 * VaneArray: an engineered 3D body made of concentric rings of folded, straight-edged vanes (compass rose, aperture,
 * turbine, crown, star fort: proportions and `pattern` decide). Drawn, not "rendered": flat cel tones, an ink contour
 * of constant width round every vane, hard cast shadows, an engraved print on the surface.
 * Use inside <Stage3D shadows lights={false}>; it brings its own light rig.
 *
 *  open     0..1 unfolding; the rim opens first, the core last (drive with an eased value)
 *  spin     radians, the whole body
 *  counter  radians, neighbouring rings turn against each other. Drive it with clicks on the beat:
 *           Σ Ease.backOut(clamp01((f - beat) / 9)) * Math.PI / vanes  -> a mechanism, not a screensaver
 *  lamp     0..1 the light in the core (accent colour): pulse it on a hit
 *  colors   one per ring, core -> rim. Alternate light and dark rings for a readable silhouette.
 *  pattern  length multipliers repeated round every even ring, e.g. [1.25, 0.8, 1, 0.8] = compass rose
 */
export type VaneArrayProps = {
  colors: string[];
  ink: string; // contours and engraving
  accent: string; // lamp
  shade: string; // tint of everything the key light does not reach
  rings?: number;
  vanes?: number; // per ring
  pattern?: number[];
  radius?: number; // root radius of the outermost ring
  core?: number; // root radius of the innermost ring, as a share of `radius`
  length?: number; // vane length on the outer ring
  overlap?: number; // 1 = neighbouring vanes just touch at the shoulder
  shoulder?: number; // where a vane is widest, 0..1 of its length
  open?: number;
  spin?: number;
  counter?: number;
  pitch?: number; // turbine pitch of each vane, radians
  curl?: number; // + bends the tip toward the viewer
  crease?: number; // height of the fold
  lift?: [number, number]; // elevation of core / rim vanes when open, radians
  line?: number; // contour width in world units (0 = none)
  lamp?: number;
  lampSize?: number;
  keyLight?: [number, number, number];
  rimLight?: [number, number, number];
  seed?: number;
  rotation?: [number, number, number];
  position?: [number, number, number];
};

type P3 = [number, number, number];
const v = (p: P3) => new THREE.Vector3(...p);

/** Folded kite in world units: root at the origin, tip at (0, len). Returns the two-facet-per-half body and its contour strip. */
const vaneGeometry = (wid: number, len: number, shoulder: number, crease: number, curl: number, line: number) => {
  const hw = wid / 2;
  const rw = hw * 0.34;
  const z = (t: number) => curl * len * t * t;
  const RL: P3 = [-rw, 0, 0];
  const RR: P3 = [rw, 0, 0];
  const RS: P3 = [0, 0, crease * rw];
  const SL: P3 = [-hw, shoulder * len, z(shoulder)];
  const SR: P3 = [hw, shoulder * len, z(shoulder)];
  const SS: P3 = [0, shoulder * len, z(shoulder) + crease * hw];
  const T: P3 = [0, len, z(1)];
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const tri = (a: P3, b: P3, c: P3, k: number) => {
    for (const p of [a, b, c]) {
      pos.push(...p);
      uv.push(0.5 + p[0] / wid, p[1] / len);
      col.push(k, k, k);
    }
  };
  const dark = 0.66; // the engraved half stays darker even when both halves face the light
  tri(RL, RS, SS, dark);
  tri(RL, SS, SL, dark);
  tri(SL, SS, T, dark);
  tri(RS, RR, SR, 1);
  tri(RS, SR, SS, 1);
  tri(SS, SR, T, 1);
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  body.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  body.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  body.computeVertexNormals();

  // contour: strips that leave the body's own facet planes outward (never coplanar-overlapping, so no z-fighting)
  const normal = (a: P3, b: P3, c: P3) => v(b).sub(v(a)).cross(v(c).sub(v(a))).normalize();
  const loop: {p: P3; n: THREE.Vector3}[] = [
    {p: RL, n: new THREE.Vector3(0, 0, 1)},
    {p: RR, n: normal(RS, RR, SR)},
    {p: SR, n: normal(SS, SR, T)},
    {p: T, n: normal(SL, SS, T)},
    {p: SL, n: normal(RL, SS, SL)},
  ];
  const N = loop.length;
  const out = loop.map(({p, n}, i) => v(loop[(i + 1) % N].p).sub(v(p)).normalize().cross(n).normalize());
  const miter = loop.map((_, i) => {
    const a = out[(i + N - 1) % N];
    const b = out[i];
    return a.clone().add(b).multiplyScalar(Math.min(7, 1 / Math.max(0.08, 1 + a.dot(b))) * line);
  });
  const e: number[] = [];
  loop.forEach(({p}, i) => {
    const j = (i + 1) % N;
    const a = v(p);
    const b = v(loop[j].p);
    const a2 = a.clone().add(miter[i]);
    const b2 = b.clone().add(miter[j]);
    for (const q of [a, a2, b2, a, b2, b]) e.push(q.x, q.y, q.z);
  });
  const edge = new THREE.BufferGeometry();
  edge.setAttribute('position', new THREE.Float32BufferAttribute(e, 3));
  return {body, edge};
};

/** Engraved print: one half hatched, the other clean with a ruler along the fold, contour arcs, halftone at the root. */
export const vanePrint = (ink: string, seed: number) => {
  const w = 384;
  const h = 960;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, w, h);
  const r = rng(seed);
  g.strokeStyle = ink;
  g.fillStyle = ink;
  // hatch on the left half
  g.save();
  g.beginPath();
  g.rect(0, 0, w / 2, h);
  g.clip();
  g.globalAlpha = 0.5;
  g.lineWidth = 4.5;
  for (let y = -w; y < h + w; y += 17) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(w / 2, y - w * 0.22);
    g.stroke();
  }
  g.restore();
  // contour arcs on the right half
  for (let i = 0; i < 6; i++) {
    const y = h * (0.24 + i * 0.11) + r() * 18;
    g.globalAlpha = i % 3 === 0 ? 0.6 : 0.3;
    g.lineWidth = i % 3 === 0 ? 6 : 3.5;
    g.beginPath();
    g.moveTo(w / 2, y - 24);
    g.quadraticCurveTo(w * 0.78, y - 18, w, y + 70);
    g.stroke();
  }
  // halftone climbing from the root
  const cell = 19;
  g.globalAlpha = 0.55;
  for (let y = 0, n = 0; y < h * 0.5; y += cell * 0.866, n++) {
    const k = 1 - y / (h * 0.5);
    for (let x = (n % 2) * cell * 0.5; x < w + cell; x += cell) {
      g.beginPath();
      g.arc(x, h - y, cell * 0.6 * Math.pow(k, 1.1), 0, Math.PI * 2);
      g.fill();
    }
  }
  // the fold, with a ruler
  g.globalAlpha = 0.95;
  g.fillRect(w / 2 - 4, 0, 8, h);
  for (let i = 0; i < 40; i++) {
    g.globalAlpha = 0.7;
    g.fillRect(w / 2, (i / 40) * h, i % 5 === 0 ? 46 : 24, 4.5);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

// dot(N, L) in half-lambert, five equal cells: shadow, shadow, half tone, full, full
export const celRamp = () => {
  const t = new THREE.DataTexture(new Uint8Array([0, 0, 118, 255, 255]), 5, 1, THREE.RedFormat);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
};

type RingSpec = {k: number; u: number; wid: number; len: number; rootOpen: number; elOpen: number};

const Ring: React.FC<{s: RingSpec; p: Required<Pick<VaneArrayProps, 'vanes' | 'pattern' | 'radius' | 'core' | 'shoulder' | 'open' | 'spin' | 'counter' | 'pitch' | 'curl' | 'crease' | 'line' | 'ink'>>; color: string; map: THREE.Texture; ramp: THREE.Texture}> = ({s, p, color, map, ramp}) => {
  const body = useRef<THREE.InstancedMesh>(null);
  const edge = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => vaneGeometry(s.wid, s.len, p.shoulder, p.crease, p.curl, p.line), [s.wid, s.len, p.shoulder, p.crease, p.curl, p.line]);
  useEffect(
    () => () => {
      geo.body.dispose();
      geo.edge.dispose();
    },
    [geo],
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useLayoutEffect(() => {
    const o = Ease.quartInOut(clamp01(p.open * 1.55 - (1 - s.u) * 0.55));
    const root = lerp(p.radius * p.core * (0.4 + 0.5 * s.u), s.rootOpen, o);
    const el = lerp(1.45, s.elOpen, o);
    const z = lerp(0.1 * (1 - s.u), 0.5 * p.radius * 0.8 * (1 - Math.pow(s.u, 0.8)), o);
    const size = 0.4 + 0.6 * o;
    const dirn = s.k % 2 ? -1 : 1;
    const turn = p.spin + dirn * p.counter;
    const M = new THREE.Matrix4();
    for (let j = 0; j < p.vanes; j++) {
      const t = ((j + (s.k % 2) * 0.5) / p.vanes) * Math.PI * 2 + turn;
      const c = Math.cos(t);
      const n = Math.sin(t);
      const dir = new THREE.Vector3(c * Math.cos(el), n * Math.cos(el), Math.sin(el));
      const side = new THREE.Vector3(n, -c, 0);
      dummy.quaternion.setFromRotationMatrix(M.makeBasis(side, dir, new THREE.Vector3().crossVectors(side, dir)));
      dummy.rotateY(p.pitch * (0.35 + 0.65 * o) * dirn);
      dummy.position.set(c * root, n * root, z);
      const m = s.k % 2 ? 0.92 : p.pattern[j % p.pattern.length];
      dummy.scale.set(size * (0.8 + 0.2 * m), size * m, size);
      dummy.updateMatrix();
      body.current?.setMatrixAt(j, dummy.matrix);
      edge.current?.setMatrixAt(j, dummy.matrix);
    }
    if (body.current) body.current.instanceMatrix.needsUpdate = true;
    if (edge.current) edge.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={body} args={[geo.body, undefined, p.vanes]} frustumCulled={false} castShadow receiveShadow>
        <meshToonMaterial color={color} map={map} gradientMap={ramp} vertexColors side={THREE.DoubleSide} toneMapped={false} />
      </instancedMesh>
      {p.line > 0 ? (
        <instancedMesh ref={edge} args={[geo.edge, undefined, p.vanes]} frustumCulled={false}>
          <meshBasicMaterial color={p.ink} side={THREE.DoubleSide} toneMapped={false} />
        </instancedMesh>
      ) : null}
    </>
  );
};

export const VaneArray: React.FC<VaneArrayProps> = ({
  colors, ink, accent, shade, rings = 6, vanes = 16, pattern = [1.25, 0.8, 1, 0.8], radius = 1.5, core = 0.3, length = 1.35, overlap = 1.15, shoulder = 0.36,
  open = 1, spin = 0, counter = 0, pitch = 0.22, curl = 0.05, crease = 0.42, lift = [0.95, 0.06], line = 0.016, lamp = 0.4, lampSize = 0.12,
  keyLight = [-6, 5, 4.6], rimLight = [5, -5, 2], seed = 1, rotation = [0, 0, 0], position = [0, 0, 0],
}) => {
  const key = useRef<THREE.DirectionalLight>(null);
  const map = useMemo(() => vanePrint(ink, seed), [ink, seed]);
  const ramp = useMemo(celRamp, []);
  useEffect(
    () => () => {
      map.dispose();
      ramp.dispose();
    },
    [map, ramp],
  );
  const reach = radius + length * 1.35;
  useLayoutEffect(() => {
    const cam = key.current?.shadow.camera as THREE.OrthographicCamera | undefined;
    if (!cam) return;
    Object.assign(cam, {left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 30});
    cam.updateProjectionMatrix();
  }, [reach]);
  const specs: RingSpec[] = Array.from({length: rings}).map((_, k) => {
    const u = rings > 1 ? k / (rings - 1) : 1;
    const rootOpen = radius * (core + (1 - core) * Math.pow(u, 0.9));
    const len = length * (0.6 + 0.4 * Math.pow(u, 0.8));
    const elOpen = lerp(lift[0], lift[1], Math.pow(u, 0.7));
    return {k, u, len, rootOpen, elOpen, wid: ((Math.PI * 2 * (rootOpen + shoulder * len * Math.cos(elOpen))) / vanes) * overlap};
  });
  const lampNow = new THREE.Color(ink).lerp(new THREE.Color(accent), clamp01(0.2 + 0.8 * lamp));
  const shared = {vanes, pattern, radius, core, shoulder, open, spin, counter, pitch, curl, crease, line, ink};
  // light budget: shade + key = the pure ring colour, so a lit facet lands exactly on the palette
  return (
    <group position={position} rotation={rotation}>
      <ambientLight intensity={Math.PI * 0.55} color={shade} />
      <directionalLight ref={key} position={keyLight} intensity={Math.PI * 0.88} color="#ffffff" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.001} shadow-normalBias={0.02} />
      <directionalLight position={rimLight} intensity={Math.PI * 0.16} color={shade} />
      <pointLight position={[0, 0, radius * 0.3]} intensity={radius * 0.95 * lamp} distance={radius * 0.95} decay={1.2} color={accent} />
      {specs.map((s) => (
        <Ring key={s.k} s={s} p={shared} color={colors[Math.min(colors.length - 1, s.k)]} map={map} ramp={ramp} />
      ))}
      {/* the core: a caged lamp in a dark seat */}
      <mesh position={[0, 0, -0.03]}>
        <circleGeometry args={[radius * core * 1.7, 48]} />
        <meshBasicMaterial color={ink} toneMapped={false} />
      </mesh>
      <group position={[0, 0, radius * 0.06]} scale={radius * lampSize * (0.6 + 0.4 * open)}>
        {/* printed target rings (a transducer face), flat on the body's plane so they stay concentric from any angle */}
        {(
          [
            [0, 0.62, lampNow],
            [0.62, 0.8, ink],
            [0.8, 1, lampNow],
            [1.5, 1.6, lampNow],
          ] as [number, number, THREE.ColorRepresentation][]
        ).map(([r0, r1, c], i) => (
          <mesh key={i}>
            <ringGeometry args={[r0, r1, 64]} />
            <meshBasicMaterial color={c} side={THREE.DoubleSide} toneMapped={false} />
          </mesh>
        ))}
        {[0, 1, 2, 3].map((k) => (
          <mesh key={k} rotation={[0, 0, (k * Math.PI) / 2]}>
            <planeGeometry args={[4.1, 0.07]} />
            <meshBasicMaterial color={lampNow} side={THREE.DoubleSide} transparent opacity={k < 2 ? 0.55 : 0} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
};
