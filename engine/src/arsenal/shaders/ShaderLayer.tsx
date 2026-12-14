import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {cancelRender, continueRender, delayRender, getRemotionEnvironment, useCurrentFrame, useVideoConfig, Video} from 'remotion';
import {NoReactInternals} from 'remotion/no-react';
import {ThreeCanvas, useVideoTexture} from '@remotion/three';
import {createPortal, useFrame, useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {fragmentShader, MASK, STYLE, StyleName, vertexShader} from './glsl';
import {hexToRgb, Palette, useTheme} from '../core/theme';
import {MediaSource, resolveSrc} from '../core/Media';

/** Lens shapes, all in fractions of the frame (0..1, y down). Animate the numbers with eased values. `ring` = outline width in px, `ringColor` defaults to the accent. */
type LensLook = {angle?: number; feather?: number; ring?: number; ringColor?: string; invert?: boolean};
export type Lens =
  | {shape: 'full'}
  | ({shape: 'ellipse'; cx: number; cy: number; rx: number; ry: number} & LensLook)
  | ({shape: 'band'; pos: number; width: number} & LensLook)
  | ({shape: 'rect'; cx: number; cy: number; rx: number; ry: number} & LensLook);

export type SceneCamera = {position?: [number, number, number]; lookAt?: [number, number, number]; fov?: number};

export type ShaderLayerProps = {
  /**
   * image  -> transparent PNG or plate
   * video  -> TK66 clip (conformed by tools/asset_prep.py)
   * node   -> a react-three-fiber scene graph (rendered to an off-screen target, then styled)
   */
  source: MediaSource;
  style: StyleName;
  lens?: Lens;
  /** Cell size in px at 1080p for dots / glyphs / pixels / hatch lines. */
  scale?: number;
  amount?: number;
  /** Override any of the theme's 3+1 colours for this layer (e.g. swap ink and base for a negative). */
  palette?: Partial<Palette>;
  /** Exposure of the source before the style. Dark or mid-tone art dies in `benday` / `ascii`: try gain 1.6-2.5, gamma 0.7-0.85. */
  gain?: number;
  gamma?: number;
  /** Source pan / zoom inside the frame. x,y in fractions of the frame (+x moves the picture right, +y down), zoom 1 = fit. */
  view?: {x?: number; y?: number; zoom?: number; rot?: number};
  fit?: 'cover' | 'contain';
  /** 0..1 radial (zoom) blur on the source, centre in frame fractions. */
  radial?: number;
  center?: [number, number];
  /** RGB split in px. */
  chroma?: number;
  /** Show the untouched source outside the lens (true) or leave it transparent (false). */
  outside?: boolean;
  /** Let the style paint an opaque ground where the source is transparent. */
  fill?: boolean;
  opacity?: number;
  seed?: number;
  sceneCamera?: SceneCamera;
  styleCss?: React.CSSProperties;
};

type U = Record<string, {value: unknown}>;

const makeUniforms = (): U => ({
  uTex: {value: null},
  uRes: {value: new THREE.Vector2(1920, 1080)},
  uTexRes: {value: new THREE.Vector2(1920, 1080)},
  uTime: {value: 0},
  uSeed: {value: 0},
  uStyle: {value: 0},
  uScale: {value: 10},
  uAmount: {value: 1},
  uInk: {value: new THREE.Vector3()},
  uBase: {value: new THREE.Vector3()},
  uPrimary: {value: new THREE.Vector3()},
  uAccent: {value: new THREE.Vector3()},
  uMask: {value: 0},
  uMaskBox: {value: new THREE.Vector4(0.5, 0.5, 0.25, 0.25)},
  uMaskAngle: {value: 0},
  uFeather: {value: 0},
  uInvert: {value: 0},
  uRing: {value: 0},
  uOutside: {value: 1},
  uCover: {value: 1},
  uView: {value: new THREE.Vector4(0, 0, 1, 0)},
  uRadial: {value: 0},
  uCenter: {value: new THREE.Vector2(0.5, 0.5)},
  uChroma: {value: 0},
  uLinear: {value: 0},
  uFill: {value: 0},
  uOpacity: {value: 1},
  uGain: {value: 1},
  uGamma: {value: 1},
  uRingCol: {value: new THREE.Vector3()},
});

const DEFAULT_SCALE: Partial<Record<StyleName, number>> = {benday: 11, ascii: 12, blueprint: 9, hatch: 9, glitch: 8, pixel: 14};

// The material is built by hand and attached as a primitive so that `material.uniforms` IS our
// uniforms object. (Passing `uniforms` as a JSX prop lets the reconciler copy the slots once, after
// which new textures and numbers would never reach the GPU.)
//
// One program per style. With all styles in one shader, Windows (ANGLE -> HLSL) needs ~20 s to compile it in every new
// browser; with the style (and "no radial blur") as compile-time constants the other branches are pruned and it takes a
// moment. The variant is picked at draw time from the live uniforms, so a layer may change style on a cut.
const materials = new WeakMap<U, Map<string, THREE.ShaderMaterial>>();
const materialFor = (uniforms: U) => {
  const style = uniforms.uStyle.value as number;
  const radial = (uniforms.uRadial.value as number) >= 0.001;
  const key = `${style}|${radial}`;
  let set = materials.get(uniforms);
  if (!set) materials.set(uniforms, (set = new Map()));
  let m = set.get(key);
  if (!m) {
    let frag = fragmentShader.replace('uniform int uStyle;', `const int uStyle = ${style};`);
    if (!radial) frag = frag.replace('uniform float uRadial;', 'const float uRadial = 0.0;');
    m = new THREE.ShaderMaterial({vertexShader, fragmentShader: frag, uniforms: uniforms as never, transparent: true, depthTest: false, depthWrite: false});
    set.set(key, m);
  }
  return m;
};
const StylePlane: React.FC<{uniforms: U; meshRef?: React.RefObject<THREE.Mesh | null>; visible?: boolean}> = ({uniforms, meshRef, visible = true}) => {
  const own = useRef<THREE.Mesh>(null);
  const ref = meshRef ?? own;
  useFrame(() => {
    if (ref.current) ref.current.material = materialFor(uniforms);
  });
  return (
    <mesh ref={ref} frustumCulled={false} visible={visible}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
};

/** `mip`: stills are often far larger than they are shown (2x art); without mip levels their line work breaks up. */
const prep = (t: THREE.Texture, mip = false) => {
  t.colorSpace = THREE.NoColorSpace;
  t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = mip;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  return t;
};

/**
 * Load an image as a texture for parts that take a `map` prop (e.g. VoronoiShatter inside Stage3D).
 * The render is held until React has committed the texture, and Stage3D re-draws on that commit.
 */
export const useImageTexture = (src: string | null | undefined) => {
  const [tex, setTexState] = useState<THREE.Texture | null>(null);
  const handle = useRef<number | null>(null);
  useEffect(() => {
    if (!src) return;
    handle.current = delayRender(`texture ${src}`);
    let alive = true;
    new THREE.TextureLoader().load(
      resolveSrc(src),
      (t) => {
        if (alive) setTexState(prep(t));
      },
      undefined,
      () => cancelRender(new Error(`useImageTexture: cannot load ${src}`)),
    );
    return () => {
      alive = false;
      if (handle.current !== null) continueRender(handle.current);
      handle.current = null;
    };
  }, [src]);
  useEffect(() => {
    if (tex && handle.current !== null) {
      continueRender(handle.current);
      handle.current = null;
    }
  }, [tex]);
  return tex;
};

const setTex = (u: U, t: THREE.Texture | null) => {
  u.uTex.value = t;
  const im = t?.image as {width?: number; height?: number; videoWidth?: number; videoHeight?: number} | undefined;
  const w = im?.videoWidth || im?.width;
  const h = im?.videoHeight || im?.height;
  if (w && h) (u.uTexRes.value as THREE.Vector2).set(w, h);
};

/**
 * Imperative texture feed: load `url`, put it straight on the uniform, re-draw the canvas, then
 * release the render. No React state in between, so a frame can never be captured with the
 * previous texture (frame-exact video, zero drift).
 */
const UrlPlane: React.FC<{url: string; uniforms: U; disposeOld: boolean}> = ({url, uniforms, disposeOld}) => {
  const advance = useThree((s) => s.advance);
  // The plane is mounted from the start (hidden) so the draw issued when the texture arrives
  // already contains it; gating the mount on React state would capture an empty canvas.
  const mesh = useRef<THREE.Mesh>(null);
  const ready = useRef(false);
  useLayoutEffect(() => {
    const h = delayRender(`ShaderLayer texture ${url.slice(-60)}`);
    let dead = false;
    new THREE.TextureLoader().load(
      url,
      (t) => {
        if (dead) {
          t.dispose();
          return;
        }
        const old = uniforms.uTex.value as THREE.Texture | null;
        setTex(uniforms, prep(t, !disposeOld)); // disposeOld = video frames
        if (disposeOld && old && old !== t) old.dispose();
        ready.current = true;
        if (mesh.current) mesh.current.visible = true;
        advance(performance.now());
        continueRender(h);
      },
      undefined,
      () => cancelRender(new Error(`ShaderLayer: cannot load ${url}`)),
    );
    return () => {
      dead = true;
      continueRender(h);
    };
  }, [url, uniforms, advance, disposeOld]);
  return <StylePlane uniforms={uniforms} meshRef={mesh} visible={ready.current} />;
};

const abs = (src: string) => new URL(resolveSrc(src), window.location.href).href;

const OffthreadPlane: React.FC<{src: string; time: number; uniforms: U}> = ({src, time, uniforms}) => {
  const url = NoReactInternals.getOffthreadVideoSource({src: abs(src), currentTime: Math.max(0, time), transparent: false, toneMapped: true});
  return <UrlPlane url={url} uniforms={uniforms} disposeOld />;
};

const PreviewVideoPlane: React.FC<{videoRef: React.RefObject<HTMLVideoElement | null>; uniforms: U}> = ({videoRef, uniforms}) => {
  const tex = useVideoTexture(videoRef);
  if (tex) tex.colorSpace = THREE.NoColorSpace;
  setTex(uniforms, tex);
  return tex ? <StylePlane uniforms={uniforms} /> : null;
};

const ScenePlane: React.FC<{children: React.ReactNode; uniforms: U; camera?: SceneCamera}> = ({children, uniforms, camera}) => {
  const {gl, size} = useThree();
  const scene = useMemo(() => new THREE.Scene(), []);
  const cam = useMemo(() => new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 500), []);
  const target = useMemo(() => new THREE.WebGLRenderTarget(size.width, size.height, {samples: 4, type: THREE.UnsignedByteType}), [size.width, size.height]);
  useEffect(() => () => target.dispose(), [target]);
  const camRef = useRef(camera);
  camRef.current = camera;
  uniforms.uTex.value = target.texture;
  (uniforms.uTexRes.value as THREE.Vector2).set(size.width, size.height);
  uniforms.uLinear.value = 1;
  useFrame(() => {
    const c = camRef.current ?? {};
    cam.fov = c.fov ?? 40;
    cam.aspect = size.width / size.height;
    cam.position.set(...(c.position ?? [0, 0, 8]));
    cam.lookAt(...(c.lookAt ?? [0, 0, 0]));
    cam.updateProjectionMatrix();
    const prev = gl.getRenderTarget();
    gl.setRenderTarget(target);
    gl.setClearColor(0x000000, 0);
    gl.clear();
    gl.render(scene, cam);
    gl.setRenderTarget(prev);
  });
  return (
    <>
      {createPortal(children, scene)}
      <StylePlane uniforms={uniforms} />
    </>
  );
};

/**
 * ShaderLayer: any source (PNG / TK66 clip / 3D scene) through any style, optionally only
 * inside a lens. Change the theme and every style re-colours; change the source and nothing
 * else needs touching.
 */
export const ShaderLayer: React.FC<ShaderLayerProps> = (p) => {
  const {width, height, fps} = useVideoConfig();
  const frame = useCurrentFrame();
  const theme = useTheme();
  const uniforms = useMemo(makeUniforms, []);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pal = {...theme.palette, ...(p.palette ?? {})};
  const lens = p.lens ?? {shape: 'full' as const};

  // ---- uniforms: plain assignments every render; everything derives from the frame ----
  (uniforms.uRes.value as THREE.Vector2).set(width, height);
  uniforms.uTime.value = frame / fps;
  uniforms.uSeed.value = p.seed ?? 0;
  uniforms.uStyle.value = STYLE[p.style];
  uniforms.uScale.value = p.scale ?? DEFAULT_SCALE[p.style] ?? 10;
  uniforms.uAmount.value = p.amount ?? 1;
  (uniforms.uInk.value as THREE.Vector3).set(...hexToRgb(pal.ink));
  (uniforms.uBase.value as THREE.Vector3).set(...hexToRgb(pal.base));
  (uniforms.uPrimary.value as THREE.Vector3).set(...hexToRgb(pal.primary));
  (uniforms.uAccent.value as THREE.Vector3).set(...hexToRgb(pal.accent));
  uniforms.uMask.value = MASK[lens.shape];
  if (lens.shape === 'band') (uniforms.uMaskBox.value as THREE.Vector4).set(0.5, lens.pos, 1, lens.width / 2);
  else if (lens.shape !== 'full') (uniforms.uMaskBox.value as THREE.Vector4).set(lens.cx, lens.cy, lens.rx, lens.ry);
  uniforms.uMaskAngle.value = lens.shape === 'full' ? 0 : lens.angle ?? 0;
  uniforms.uFeather.value = lens.shape === 'full' ? 0 : lens.feather ?? 0;
  uniforms.uInvert.value = lens.shape !== 'full' && lens.invert ? 1 : 0;
  uniforms.uRing.value = lens.shape === 'full' ? 0 : lens.ring ?? 0;
  (uniforms.uRingCol.value as THREE.Vector3).set(...hexToRgb((lens.shape !== 'full' && lens.ringColor) || pal.accent));
  uniforms.uGain.value = p.gain ?? 1;
  uniforms.uGamma.value = p.gamma ?? 1;
  uniforms.uOutside.value = p.outside === false ? 0 : 1;
  uniforms.uCover.value = (p.fit ?? 'cover') === 'cover' ? 1 : 0;
  (uniforms.uView.value as THREE.Vector4).set(p.view?.x ?? 0, p.view?.y ?? 0, p.view?.zoom ?? 1, p.view?.rot ?? 0);
  uniforms.uRadial.value = p.radial ?? 0;
  (uniforms.uCenter.value as THREE.Vector2).set(p.center?.[0] ?? 0.5, p.center?.[1] ?? 0.5);
  uniforms.uChroma.value = p.chroma ?? 0;
  uniforms.uLinear.value = p.source.kind === 'node' ? 1 : 0;
  uniforms.uFill.value = p.fill ? 1 : 0;
  uniforms.uOpacity.value = p.opacity ?? 1;

  const css: React.CSSProperties = {position: 'absolute', inset: 0, ...p.styleCss};
  const canvas = (child: React.ReactNode) => (
    <ThreeCanvas width={width} height={height} style={css} dpr={1} gl={{alpha: true, antialias: false, premultipliedAlpha: true}} flat linear>
      {child}
    </ThreeCanvas>
  );
  if (p.source.kind === 'image') return canvas(<UrlPlane url={abs(p.source.src)} uniforms={uniforms} disposeOld={false} />);
  if (p.source.kind === 'node') return canvas(<ScenePlane uniforms={uniforms} camera={p.sceneCamera}>{p.source.node}</ScenePlane>);
  const start = Math.round(p.source.startFrom ?? 0);
  const rate = p.source.playbackRate ?? 1;
  if (getRemotionEnvironment().isRendering) return canvas(<OffthreadPlane src={p.source.src} time={(frame * rate + start) / fps} uniforms={uniforms} />);
  return (
    <>
      <Video ref={videoRef} src={resolveSrc(p.source.src)} trimBefore={start} playbackRate={rate} muted style={{position: 'absolute', opacity: 0, width: 4, height: 4}} />
      {canvas(<PreviewVideoPlane videoRef={videoRef} uniforms={uniforms} />)}
    </>
  );
};

/** Local style "perspective lens": the source is untouched outside, restyled inside the moving lens. */
export const StyleLens: React.FC<Omit<ShaderLayerProps, 'lens'> & {lens: Exclude<Lens, {shape: 'full'}>}> = (p) => <ShaderLayer {...p} />;
