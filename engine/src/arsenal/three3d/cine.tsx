// Cinema-grade 3D: dark-light PBR metal, light cores, depth of field, glass, mirrored light tunnels.
// Use these when 3D shares a film with painted or filmed art: flat ink-outline 3D next to rendered
// anime art reads as a toy. Everything is a pure function of props; no clocks, no accumulated state.
import React, {useEffect, useLayoutEffect, useMemo, useRef} from 'react';
import {useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useFrame, useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {FullScreenQuad, Pass} from 'three/examples/jsm/postprocessing/Pass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {ThemeProvider, useTheme} from '../core/theme';
import {BeatBridge, useBeatContext} from '../core/beats';
import {hash2, rng} from '../core/random';
import {Cam3D, Redraw, Rig} from './Stage3D';

type V3 = [number, number, number];
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const hdr = (hex: string, gain: number) => new THREE.Color(hex).multiplyScalar(gain);

// ---------------------------------------------------------------------------------------------
// Stage
// ---------------------------------------------------------------------------------------------
export type CineEnv = {
  /** Large soft box, upper right front: the main highlight on metal. */
  key?: string;
  /** Narrow strip behind left: the coloured edge light. */
  rim?: string;
  /** Low fill from below. */
  fill?: string;
  /** The dark room itself. */
  room?: string;
  gain?: number;
};
export type CineBloom = {strength?: number; radius?: number; threshold?: number};
export type CineDof = {
  /** World distance from the camera that is sharp. */
  focus: number;
  /** Blur gained per world unit away from the focus (0.002 soft … 0.006 macro). */
  aperture?: number;
  /** Largest blur, as a share of the frame (0.012 ≈ 23 px at 1080p). */
  maxblur?: number;
};

const buildEnv = (gl: THREE.WebGLRenderer, e: CineEnv) => {
  const s = new THREE.Scene();
  const g = e.gain ?? 1;
  const panel = (color: string, gain: number, pos: V3, w: number, h: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: hdr(color, gain * g), side: THREE.DoubleSide}));
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), new THREE.MeshBasicMaterial({color: new THREE.Color(e.room ?? '#020203'), side: THREE.BackSide})));
  panel(e.key ?? '#fff4e0', 5, [14, 18, 14], 16, 9);
  panel(e.key ?? '#fff4e0', 14, [-4, 22, 2], 30, 0.9); // a long thin tube: the streak that runs round polished rings
  panel(e.key ?? '#fff4e0', 10, [20, 2, -6], 0.8, 26);
  panel(e.rim ?? '#6fd0ff', 9, [-20, 5, -12], 4, 26);
  panel(e.fill ?? '#3a2a20', 1.6, [0, -18, 10], 30, 12);
  const pm = new THREE.PMREMGenerator(gl);
  const rt = pm.fromScene(s, 0.03);
  pm.dispose();
  s.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  });
  return rt;
};

const Env: React.FC<{env: CineEnv}> = ({env}) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const key = JSON.stringify(env);
  useLayoutEffect(() => {
    const rt = buildEnv(gl, env);
    scene.environment = rt.texture;
    return () => {
      scene.environment = null;
      rt.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, key]);
  return null;
};

const DOF_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const DOF_HEAD = `
varying vec2 vUv;
uniform sampler2D tColor; uniform sampler2D tDepth;
uniform float uNear; uniform float uFar; uniform float uFocus; uniform float uAperture; uniform float uMax; uniform float uAspect; uniform float uPx;
float coc(vec2 uv){
  float z = texture2D(tDepth, uv).x * 2.0 - 1.0;
  float d = 2.0 * uNear * uFar / ((uFar + uNear) - z * (uFar - uNear));
  return min(abs(d - uFocus) * uAperture, uMax);
}`;
// Gather with a golden-angle disc turned per pixel: a sample counts when its own blur disc reaches this pixel,
// weighted by 1 / disc area, so sharp things stay sharp and far lights open into discs.
const DOF_GATHER = `${DOF_HEAD}
void main(){
  float c0 = coc(vUv);
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float e = uPx * 0.75;
  float e2 = uPx * 3.0;
  float w0 = 1.0 / (max(c0, e2) * max(c0, e2));
  vec3 acc = texture2D(tColor, vUv).rgb * w0; float ws = w0;
  for (int i = 1; i <= 96; i++) {
    float fi = float(i);
    float r = sqrt(fi / 96.0) * uMax;
    float a = n * 6.2831853 + fi * 2.39996323;
    vec2 uv = vUv + vec2(cos(a), sin(a) * uAspect) * r;
    float cs = coc(uv);
    float w = smoothstep(r - e, r + e, cs) / (max(cs, e2) * max(cs, e2));
    acc += texture2D(tColor, uv).rgb * w; ws += w;
  }
  gl_FragColor = vec4(acc / ws, 1.0);
}`;
// Second stage: closes the gaps between the gather samples (radius = sample spacing), only where there is blur.
const DOF_FILL = `${DOF_HEAD}
void main(){
  float c0 = coc(vUv);
  float r = min(c0, uMax) * 0.2;
  vec3 acc = texture2D(tColor, vUv).rgb; float ws = 1.0;
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 0.5235988 + 0.26;
    float k = (mod(float(i), 2.0) < 0.5) ? 1.0 : 0.55;
    vec2 uv = vUv + vec2(cos(a), sin(a) * uAspect) * r * k;
    float w = step(r * k * 0.5, coc(uv) + uPx);
    acc += texture2D(tColor, uv).rgb * w; ws += w;
  }
  gl_FragColor = vec4(acc / ws, 1.0);
}`;

class DofPass extends Pass {
  uniforms: Record<string, THREE.IUniform>;
  private gather: FullScreenQuad;
  private fill: FullScreenQuad;
  private tmp: THREE.WebGLRenderTarget;
  constructor(w: number, h: number) {
    super();
    this.uniforms = {
      tColor: {value: null}, tDepth: {value: null}, uNear: {value: 0.1}, uFar: {value: 200}, uFocus: {value: 8}, uAperture: {value: 0.003},
      uMax: {value: 0.012}, uAspect: {value: w / h}, uPx: {value: 1 / h},
    };
    const mat = (frag: string) => new THREE.ShaderMaterial({uniforms: this.uniforms, vertexShader: DOF_VERT, fragmentShader: frag, depthTest: false, depthWrite: false});
    this.gather = new FullScreenQuad(mat(DOF_GATHER));
    this.fill = new FullScreenQuad(mat(DOF_FILL));
    this.tmp = new THREE.WebGLRenderTarget(w, h, {type: THREE.HalfFloatType, depthBuffer: false});
  }
  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget) {
    const u = this.uniforms;
    u.tDepth.value = readBuffer.depthTexture;
    u.tColor.value = readBuffer.texture;
    renderer.setRenderTarget(this.tmp);
    this.gather.render(renderer);
    u.tColor.value = this.tmp.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.fill.render(renderer);
  }
  dispose() {
    this.tmp.dispose();
    this.gather.dispose();
    this.fill.dispose();
  }
}

const Post: React.FC<{bloom: CineBloom; dof?: CineDof; exposure: number}> = (p) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const ref = useRef(p);
  ref.current = p;
  const hasDof = !!p.dof;
  const chain = useMemo(() => {
    const rt = new THREE.WebGLRenderTarget(size.width, size.height, {type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(size.width, size.height)});
    const composer = new EffectComposer(gl, rt);
    composer.setPixelRatio(1);
    composer.setSize(size.width, size.height);
    composer.addPass(new RenderPass(scene, camera));
    const bokeh = hasDof ? new DofPass(size.width, size.height) : null;
    if (bokeh) composer.addPass(bokeh);
    const bloom = new UnrealBloomPass(new THREE.Vector2(size.width, size.height), 0.8, 0.6, 0.9);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    return {composer, bokeh, bloom};
  }, [gl, scene, camera, size.width, size.height, hasDof]);
  useEffect(() => () => { chain.bokeh?.dispose(); chain.composer.dispose(); }, [chain]);
  useFrame(() => {
    const q = ref.current;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = q.exposure;
    chain.bloom.strength = q.bloom.strength ?? 0.8;
    chain.bloom.radius = q.bloom.radius ?? 0.6;
    chain.bloom.threshold = q.bloom.threshold ?? 0.9;
    if (chain.bokeh && q.dof) {
      const u = chain.bokeh.uniforms;
      const pc = camera as THREE.PerspectiveCamera;
      u.uNear.value = pc.near;
      u.uFar.value = pc.far;
      u.uFocus.value = q.dof.focus;
      u.uAperture.value = q.dof.aperture ?? 0.003;
      u.uMax.value = q.dof.maxblur ?? 0.012;
    }
    chain.composer.render();
  }, 1);
  return null;
};

/**
 * Dark-light 3D stage: physically based materials lit by a studio of light panels (reflections on
 * metal and glass), filmic tone curve, bloom on everything brighter than white, optional depth of
 * field. Opaque by design: it is a shot, or the back of a sandwich. To lay it over a 2D plate give
 * `style={{mixBlendMode: 'screen'}}` and keep `background` black.
 */
export const CineStage3D: React.FC<{
  children: React.ReactNode;
  camera?: Cam3D;
  background?: string;
  env?: CineEnv;
  exposure?: number;
  bloom?: CineBloom;
  dof?: CineDof;
  /** Distance haze toward `background`: 0.02 light … 0.08 thick. Gives a tunnel or a field its depth. */
  haze?: number;
  style?: React.CSSProperties;
}> = ({children, camera = {}, background = '#030305', env = {}, exposure = 1, bloom = {}, dof, haze = 0, style}) => {
  const {width, height} = useVideoConfig();
  const theme = useTheme();
  const beat = useBeatContext();
  return (
    <ThreeCanvas
      width={width}
      height={height}
      dpr={1}
      camera={{fov: camera.fov ?? 40, near: 0.1, far: 200, position: [0, 0, 8]}}
      gl={{alpha: false, antialias: false}}
      style={{position: 'absolute', inset: 0, ...style}}
    >
      <ThemeProvider theme={theme}>
        <BeatBridge value={beat}>
          <color attach="background" args={[background]} />
          {haze > 0 ? <fogExp2 attach="fog" args={[background, haze]} /> : null}
          <Env env={env} />
          <Rig cam={camera} />
          {children}
          <Post bloom={bloom} dof={dof} exposure={exposure} />
          <Redraw />
        </BeatBridge>
      </ThemeProvider>
    </ThreeCanvas>
  );
};

// ---------------------------------------------------------------------------------------------
// Textures drawn once (seeded)
// ---------------------------------------------------------------------------------------------
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = false) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
};
/** Brushed metal: fine streaks along u (they run round a lathe-turned ring). */
const brushTex = (seed: number) =>
  canvasTex(512, 512, (g) => {
    const r = rng(seed);
    g.fillStyle = '#808080';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1400; i++) {
      const v = Math.floor(70 + r() * 150);
      g.strokeStyle = `rgba(${v},${v},${v},${0.25 + r() * 0.5})`;
      g.lineWidth = 0.5 + r() * 1.4;
      const y = r() * 512;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(512, y);
      g.stroke();
    }
  });
/** Brushed metal turned on a lathe, seen from above: concentric streaks. */
const spinTex = (seed: number) =>
  canvasTex(1024, 1024, (g) => {
    const r = rng(seed);
    g.fillStyle = '#808080';
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 900; i++) {
      const v = Math.floor(60 + r() * 160);
      g.strokeStyle = `rgba(${v},${v},${v},${0.2 + r() * 0.5})`;
      g.lineWidth = 0.5 + r() * 1.6;
      g.beginPath();
      g.arc(512, 512, r() * 720, 0, Math.PI * 2);
      g.stroke();
    }
  });
const glowTex = () =>
  canvasTex(
    256,
    256,
    (g) => {
      const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.12, 'rgba(255,255,255,0.55)');
      grad.addColorStop(0.35, 'rgba(255,255,255,0.14)');
      grad.addColorStop(0.7, 'rgba(255,255,255,0.03)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 256, 256);
    },
    true,
  );
/** One light shaft: bright at the root (left), thinning to nothing, soft across. */
const rayTex = () =>
  canvasTex(
    256,
    64,
    (g) => {
      const img = g.createImageData(256, 64);
      for (let y = 0; y < 64; y++)
        for (let x = 0; x < 256; x++) {
          const u = x / 255;
          const v = Math.abs(y / 63 - 0.5) * 2;
          const a = Math.pow(1 - u, 2.2) * Math.pow(Math.max(0, 1 - v / (0.15 + 0.85 * (1 - u))), 2);
          const i = (y * 256 + x) * 4;
          img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
          img.data[i + 3] = Math.round(255 * a);
        }
      g.putImageData(img, 0, 0);
    },
    true,
  );

/** Flat band turned on a lathe (axis = local Y): inner radius, outer radius, half thickness, chamfer. */
const bandPoints = (ri: number, ro: number, t: number, c: number) =>
  [
    [ri, -t + c], [ri + c, -t], [ro - c, -t], [ro, -t + c], [ro, t - c], [ro - c, t], [ri + c, t], [ri, t - c], [ri, -t + c],
  ].map(([x, y]) => new THREE.Vector2(x, y));

// ---------------------------------------------------------------------------------------------
// LightCoreAstrolabe
// ---------------------------------------------------------------------------------------------
/**
 * A machined instrument round a core of light: bezel, brushed scale ring with inlaid ticks, three
 * gimbal rings that swing out of the plate, faceted pointers, a hub, and a core that throws shafts.
 * `open` 0 → 1 deploys it (gimbals leave the plate, pointers extend, the core ignites); give it an
 * eased value and it wakes in order. The dial faces +Z.
 */
export const LightCoreAstrolabe: React.FC<{
  radius?: number;
  /** Main metal (gold, bronze, steel…) and the second metal of the scale ring. */
  metal?: string;
  metal2?: string;
  /** Back plate. */
  dark?: string;
  /** Colour of the core, the inlaid ticks and the beads. */
  core?: string;
  open?: number;
  /** Radians: master turn of the gimbals (each takes its own share). */
  spin?: number;
  /** Radians: turn of the pointer star. */
  needle?: number;
  /** Radians: turn of the scale ring. */
  scale?: number;
  /** Brightness of the core: 0 dark … 1 lit … 2+ flare (drive it with the beat). */
  coreGain?: number;
  rays?: number;
  /** Radians: slow turn of the light shafts. */
  rayTurn?: number;
  ticks?: number;
  roughness?: number;
  seed?: number;
  position?: V3;
  rotation?: V3;
}> = ({
  radius: R = 2.4, metal = '#d2a85a', metal2 = '#9aa3ad', dark = '#101216', core = '#ffd7a0', open = 1, spin = 0, needle = 0, scale = 0,
  coreGain = 1, rays = 14, rayTurn = 0, ticks = 120, roughness = 0.3, seed = 1, position = [0, 0, 0], rotation = [0, 0, 0],
}) => {
  const tex = useMemo(() => ({brush: brushTex(seed), turned: spinTex(seed + 3), glow: glowTex(), ray: rayTex()}), [seed]);
  useEffect(() => () => Object.values(tex).forEach((t) => t.dispose()), [tex]);
  const geo = useMemo(
    () => ({
      bezel: new THREE.LatheGeometry(bandPoints(0.9 * R, R, 0.1 * R * 0.42, 0.012 * R), 160),
      scaleRing: new THREE.LatheGeometry(bandPoints(0.71 * R, 0.885 * R, 0.022 * R, 0.006 * R), 160),
      inner: new THREE.LatheGeometry(bandPoints(0.4 * R, 0.455 * R, 0.03 * R, 0.008 * R), 128),
      gimbal: [0.66, 0.585, 0.51].map((k) => new THREE.LatheGeometry(bandPoints(k * R - 0.02 * R, k * R + 0.02 * R, 0.011 * R, 0.004 * R), 128)),
      plate: new THREE.CylinderGeometry(0.9 * R, 0.9 * R, 0.02 * R, 128),
      tick: new THREE.BoxGeometry(1, 1, 1),
      pointer: new THREE.ConeGeometry(1, 1, 4, 1).translate(0, 0.5, 0),
      hub: new THREE.CylinderGeometry(0.085 * R, 0.1 * R, 0.07 * R, 48),
      ball: new THREE.SphereGeometry(1, 32, 16),
      ray: new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0),
    }),
    [R],
  );
  useEffect(() => () => Object.values(geo).flat().forEach((g) => g.dispose()), [geo]);
  const o = (k: number) => clamp01(open * 1.5 - k * 0.25);
  const lit = Math.max(0, coreGain) * clamp01(open * 2 - 0.6);
  const m1 = {color: metal, metalness: 1, roughness, roughnessMap: tex.brush, bumpMap: tex.brush, bumpScale: 0.25, envMapIntensity: 1.25} as const;
  const tickCount = Math.max(12, Math.round(ticks));
  return (
    <group position={position} rotation={rotation}>
      {/* everything below is modelled with its axis on Y; this turn makes the dial face +Z */}
      <group rotation={[Math.PI / 2, 0, 0]}>
        <mesh geometry={geo.plate} position={[0, -0.05 * R, 0]}>
          <meshStandardMaterial color={dark} metalness={1} roughness={0.42} roughnessMap={tex.turned} bumpMap={tex.turned} bumpScale={0.35} envMapIntensity={0.9} />
        </mesh>
        <mesh geometry={geo.bezel}>
          <meshStandardMaterial {...m1} />
        </mesh>
        <group rotation={[0, scale, 0]}>
          <mesh geometry={geo.scaleRing} position={[0, -0.015 * R, 0]}>
            <meshStandardMaterial color={metal2} metalness={1} roughness={roughness + 0.08} roughnessMap={tex.brush} bumpMap={tex.brush} bumpScale={0.3} envMapIntensity={1.1} />
          </mesh>
          {Array.from({length: tickCount}).map((_, i) => {
            const major = i % 15 === 0;
            const mid = i % 5 === 0;
            const len = (major ? 0.13 : mid ? 0.085 : 0.045) * R;
            const a = (i / tickCount) * Math.PI * 2;
            const r = 0.875 * R - len / 2;
            return (
              <mesh key={i} geometry={geo.tick} position={[Math.cos(a) * r, 0.012 * R, Math.sin(a) * r]} rotation={[0, -a, 0]} scale={[len, 0.008 * R, (major ? 0.014 : 0.007) * R]}>
                {major ? <meshBasicMaterial color={hdr(core, 0.3 + 1.5 * lit)} /> : <meshStandardMaterial color={dark} metalness={0.6} roughness={0.5} />}
              </mesh>
            );
          })}
        </group>
        <mesh geometry={geo.inner}>
          <meshStandardMaterial {...m1} />
        </mesh>
        {geo.gimbal.map((g, k) => {
          const e = o(k);
          const tilt = e * (0.55 + 0.28 * k) * (k % 2 ? -1 : 1);
          const rr = [0.66, 0.585, 0.51][k] * R;
          const bead = spin * (0.9 + 0.5 * k) + k * 2.1;
          return (
            <group key={k} rotation={[tilt + Math.sin(spin * (0.6 + 0.2 * k) + k) * 0.35 * e, k * 1.05 + spin * (0.35 + 0.15 * k), 0]}>
              <mesh geometry={g}>
                <meshStandardMaterial color={k === 1 ? metal2 : metal} metalness={1} roughness={Math.max(0.12, roughness - 0.1)} roughnessMap={tex.brush} envMapIntensity={1.5} />
              </mesh>
              <mesh geometry={geo.ball} position={[Math.cos(bead) * rr, 0, Math.sin(bead) * rr]} scale={0.022 * R}>
                <meshBasicMaterial color={hdr(core, 0.4 + 2 * lit)} />
              </mesh>
            </group>
          );
        })}
        <group rotation={[0, needle, 0]} position={[0, 0.035 * R, 0]}>
          {Array.from({length: 8}).map((_, i) => {
            const long = i % 2 === 0;
            const e = o(long ? 1 : 2);
            const L = (long ? 0.86 : 0.5) * R * e;
            return (
              <group key={i} rotation={[0, (i / 8) * Math.PI * 2, 0]}>
                <mesh geometry={geo.pointer} rotation={[0, 0, -Math.PI / 2]} scale={[(long ? 0.05 : 0.036) * R, Math.max(0.001, L), 0.02 * R]}>
                  <meshStandardMaterial color={long ? metal : metal2} metalness={1} roughness={0.16} flatShading envMapIntensity={1.7} />
                </mesh>
              </group>
            );
          })}
        </group>
        <mesh geometry={geo.hub} position={[0, 0.03 * R, 0]}>
          <meshStandardMaterial color={metal} metalness={1} roughness={0.2} envMapIntensity={1.5} />
        </mesh>
      </group>
      {/* the core and its light sit in front of the hub */}
      <group position={[0, 0, 0.1 * R]}>
        <mesh geometry={geo.ball} scale={0.062 * R}>
          <meshBasicMaterial color={hdr(core, 0.3 + 4.5 * lit)} />
        </mesh>
        <pointLight color={core} intensity={4 * lit * R} distance={R * 4} decay={2} position={[0, 0, 0.25 * R]} />
        <sprite scale={[R * (0.8 + 0.5 * lit), R * (0.8 + 0.5 * lit), 1]}>
          <spriteMaterial map={tex.glow} color={hdr(core, 0.3 * lit)} blending={THREE.AdditiveBlending} depthWrite={false} depthTest={false} transparent />
        </sprite>
        <group rotation={[0, 0, rayTurn]}>
          {Array.from({length: rays}).map((_, i) => {
            const h = hash2(i, seed + 9);
            const h2 = hash2(i, seed + 10);
            return (
              <mesh key={i} geometry={geo.ray} rotation={[0, 0, ((i + h * 0.7) / rays) * Math.PI * 2]} scale={[R * (1.1 + 1.5 * h2) * (0.5 + 0.5 * Math.min(1.5, lit)), R * (0.05 + 0.16 * h), 1]}>
                <meshBasicMaterial map={tex.ray} color={hdr(core, (0.06 + 0.12 * h2) * lit)} blending={THREE.AdditiveBlending} depthWrite={false} transparent side={THREE.DoubleSide} />
              </mesh>
            );
          })}
        </group>
      </group>
      <directionalLight position={[5, 7, 9]} intensity={1.1} />
    </group>
  );
};

// ---------------------------------------------------------------------------------------------
// GlassGlyphRain
// ---------------------------------------------------------------------------------------------
const glyphTex = (s: string, font: string, weight: number | string) =>
  canvasTex(
    512,
    512,
    (g) => {
      g.clearRect(0, 0, 512, 512);
      let px = 380;
      g.font = `${weight} ${px}px ${font}`;
      const w = g.measureText(s).width;
      if (w > 420) px = Math.floor((px * 420) / w);
      g.font = `${weight} ${px}px ${font}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#fff';
      g.fillText(s, 256, 272);
    },
    true,
  );

/**
 * Slabs of glass, each engraved with one glowing sign of the film's own notation, falling through
 * a deep field. Put it in `<CineStage3D dof={{focus}}>`: the few slabs at the focus distance are
 * sharp, the rest melt into discs of light. `fall` moves them (world units, wraps), `burst` 0 → 1
 * throws them outward from `origin` and past the camera (an entrance or a way into the next shot).
 */
export const GlassGlyphRain: React.FC<{
  symbols: string[];
  count?: number;
  /** Width, height, depth of the field; depth runs from z = 0 back to -depth. */
  area?: V3;
  fall?: number;
  /** Radians: master tumble (each slab takes its own share on two axes). */
  tumble?: number;
  burst?: number;
  origin?: [number, number];
  size?: number;
  /** Glass tint and the colour of the engraved light. */
  tint?: string;
  glow?: string;
  glowGain?: number;
  font?: string;
  weight?: number | string;
  seed?: number;
  position?: V3;
}> = ({
  symbols, count = 70, area = [16, 10, 18], fall = 0, tumble = 0, burst = 0, origin = [0, 0], size = 0.8, tint = '#cfe9ff', glow = '#9fe0ff',
  glowGain = 1.6, font = "'Noto Serif SC', 'Bodoni Moda', serif", weight = 600, seed = 1, position = [0, 0, 0],
}) => {
  const key = symbols.join('\u0001');
  const tex = useMemo(() => symbols.map((s) => glyphTex(s, font, weight)), [key, font, weight]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => tex.forEach((t) => t.dispose()), [tex]);
  const geo = useMemo(() => {
    const slab = [new THREE.BoxGeometry(1, 1.25, 0.1), new THREE.CylinderGeometry(0.66, 0.66, 0.1, 6).rotateX(Math.PI / 2), new THREE.BoxGeometry(1.5, 0.9, 0.08)];
    return {slab, edge: slab.map((s) => new THREE.EdgesGeometry(s, 20)), face: new THREE.PlaneGeometry(0.82, 0.82)};
  }, []);
  useEffect(() => () => [...geo.slab, ...geo.edge, geo.face].forEach((g) => g.dispose()), [geo]);
  const [W, H, D] = area;
  const b = clamp01(burst);
  const be = b * b * (3 - 2 * b);
  return (
    <group position={position}>
      {Array.from({length: count}).map((_, i) => {
        const h = (k: number) => hash2(i, seed * 31 + k);
        const kind = Math.floor(h(0) * 3) % 3;
        const x0 = (h(1) - 0.5) * W;
        const z0 = -h(2) * D;
        const speed = 0.6 + h(3) * 0.9;
        const y0 = ((((h(4) * H - fall * speed) % H) + H) % H) - H / 2;
        const dx = x0 - origin[0];
        const dy = y0 - origin[1];
        const dl = Math.hypot(dx, dy) || 1;
        const push = be * (5 + 9 * h(5));
        const s = size * (0.55 + 0.9 * h(6));
        const rx = h(7) * 6.28 + tumble * (0.5 + h(8)) * (h(9) > 0.5 ? 1 : -1);
        const ry = h(10) * 6.28 + tumble * (0.4 + h(11) * 0.9);
        const gi = Math.floor(h(12) * tex.length) % tex.length;
        return (
          <group key={i} position={[x0 + (dx / dl) * push, y0 + (dy / dl) * push, z0 + be * (6 + 10 * h(13))]} rotation={[rx * 0.35, ry, h(14) * 0.6 - 0.3]} scale={s}>
            <mesh geometry={geo.slab[kind]}>
              <meshPhysicalMaterial color={tint} metalness={0} roughness={0.06} transmission={1} thickness={0.5} ior={1.5} attenuationColor={tint} attenuationDistance={1.2} envMapIntensity={1.6} clearcoat={1} clearcoatRoughness={0.05} />
            </mesh>
            <lineSegments geometry={geo.edge[kind]}>
              <lineBasicMaterial color={hdr(glow, 1.5)} transparent opacity={0.95} />
            </lineSegments>
            {[kind === 2 ? 0.05 : 0.06, kind === 2 ? -0.05 : -0.06].map((z) => (
              <mesh key={z} geometry={geo.face} position={[0, 0, z]} rotation={[0, z < 0 ? Math.PI : 0, 0]}>
                <meshBasicMaterial map={tex[gi]} color={hdr(glow, glowGain * (0.6 + 0.8 * h(15)))} transparent alphaTest={0.06} side={THREE.FrontSide} />
              </mesh>
            ))}
          </group>
        );
      })}
      <directionalLight position={[-4, 6, 6]} intensity={1.2} />
    </group>
  );
};

// ---------------------------------------------------------------------------------------------
// MirrorLightTunnel
// ---------------------------------------------------------------------------------------------
const tunnelEnv = (gl: THREE.WebGLRenderer, lights: string[], gain: number, core: string) => {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(60, 24, 12), new THREE.MeshBasicMaterial({color: '#010101', side: THREE.BackSide})));
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(6, 0.16, 8, 48), new THREE.MeshBasicMaterial({color: hdr(lights[i % lights.length], gain * 1.6)}));
    m.position.z = -18 + i * 4.5;
    s.add(m);
  }
  const far = new THREE.Mesh(new THREE.CircleGeometry(3, 32), new THREE.MeshBasicMaterial({color: hdr(core, gain * 2.5)}));
  far.position.z = -30;
  s.add(far);
  const pm = new THREE.PMREMGenerator(gl);
  const rt = pm.fromScene(s, 0.01);
  pm.dispose();
  s.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  });
  return rt;
};

/**
 * A tunnel of polished metal panels with seams of light, flown through toward a bright end. The
 * panels mirror the seams, so the light runs along the walls as streaks. `travel` = distance flown
 * (frame-driven, eased by the caller); rings wrap, the tunnel never ends. Use `<CineStage3D haze>`.
 * Camera near z = 0 looking down -Z.
 */
export const MirrorLightTunnel: React.FC<{
  sides?: number;
  rings?: number;
  spacing?: number;
  radius?: number;
  travel?: number;
  /** Radians of rotation per ring (0 keeps the corner rails). */
  twist?: number;
  roll?: number;
  metal?: string;
  /** Seam colours, cycled ring by ring. */
  lights: string[];
  lightGain?: number;
  /** The light at the far end. */
  core?: string;
  coreGain?: number;
  roughness?: number;
  position?: V3;
}> = ({sides = 6, rings = 22, spacing = 2.2, radius = 2.6, travel = 0, twist = 0, roll = 0, metal = '#d9b46a', lights, lightGain = 1, core, coreGain = 1, roughness = 0.14, position = [0, 0, 0]}) => {
  const gl = useThree((s) => s.gl);
  const lk = lights.join(',');
  const coreC = core ?? lights[0];
  const env = useMemo(() => tunnelEnv(gl, lights, 1, coreC), [gl, lk, coreC]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => env.dispose(), [env]);
  const glow = useMemo(() => glowTex(), []);
  useEffect(() => () => glow.dispose(), [glow]);
  const box = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const disc = useMemo(() => new THREE.CircleGeometry(1, 48), []);
  useEffect(() => () => { box.dispose(); disc.dispose(); }, [box, disc]);
  const len = rings * spacing;
  const apo = radius * Math.cos(Math.PI / sides);
  const edge = 2 * radius * Math.sin(Math.PI / sides);
  return (
    <group position={position} rotation={[0, 0, roll]}>
      {Array.from({length: rings}).map((_, i) => {
        const d = i * spacing + travel;
        const z0 = ((d % len) + len) % len;
        const idx = i - Math.floor(d / len) * rings;
        const light = lights[(((idx % lights.length) + lights.length) % lights.length)];
        return (
          <group key={i} position={[0, 0, -len + z0]} rotation={[0, 0, idx * twist]}>
            {Array.from({length: sides}).map((__, k) => {
              const a = ((k + 0.5) / sides) * Math.PI * 2;
              return (
                <group key={k} rotation={[0, 0, a]}>
                  <mesh geometry={box} position={[apo + 0.03, 0, 0]} scale={[0.06, edge * 0.985, spacing * 0.93]}>
                    <meshStandardMaterial color={metal} metalness={1} roughness={roughness} envMap={env.texture} envMapIntensity={1} />
                  </mesh>
                  <mesh geometry={box} position={[apo - 0.02, 0, spacing * 0.5]} scale={[0.04, edge * 0.96, 0.05]}>
                    <meshBasicMaterial color={hdr(light, 1.5 * lightGain)} />
                  </mesh>
                </group>
              );
            })}
          </group>
        );
      })}
      {twist === 0
        ? Array.from({length: sides}).map((_, k) => {
            const a = (k / sides) * Math.PI * 2;
            return (
              <mesh key={k} geometry={box} position={[Math.cos(a) * (radius - 0.05), Math.sin(a) * (radius - 0.05), -len / 2]} scale={[0.035, 0.035, len]}>
                <meshBasicMaterial color={hdr(coreC, 1.1 * lightGain)} />
              </mesh>
            );
          })
        : null}
      <mesh geometry={disc} position={[0, 0, -len]} scale={radius * 0.5}>
        <meshBasicMaterial color={hdr(coreC, 3 * coreGain)} fog={false} />
      </mesh>
      <sprite position={[0, 0, -len + 1]} scale={[radius * 2.6 * coreGain, radius * 2.6 * coreGain, 1]}>
        <spriteMaterial map={glow} color={hdr(coreC, 0.5 * coreGain)} blending={THREE.AdditiveBlending} depthWrite={false} transparent fog={false} />
      </sprite>
      <pointLight color={coreC} intensity={5 * lightGain} distance={14} decay={2} position={[0, 0, -3]} />
    </group>
  );
};
