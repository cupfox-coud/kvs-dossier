// FATHOM · ACT 3/4 · two GLSL layers the arsenal does not have. Owned by act-builder #3.
//   <LitHero>  the hero cutout relit from its own lantern (halftone lime on the plates that face the lamp, a thin fog
//              rim inside the contour on the key side, body sinking into the ink), with swaying hoses / ribbons and a small 2.5D swing. Uses the
//              <hero>.png.depth.png relief that asset_prep.py writes next to every cutout.
//   <ClipFx>   a TK66 clip locked to the 3+1 palette with the living light kept (`grade`), only its bright bodies with
//              alpha so type can stand BEHIND them (`key`), a two-ink negative plate on fog paper (`plate`), an engraved
//              line relief (`engrave`), and Ben-Day / ASCII prints with exposure control (`benday`, `ascii`), which the
//              arsenal's versions lack (mid-tone sources go dark there). `image` runs the same prints on a cutout.
// Both take the same `view` as ShaderLayer, so kit.aim() places all of them. Pure functions of the frame.
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import {AbsoluteFill, cancelRender, continueRender, delayRender, Freeze, getRemotionEnvironment, useCurrentFrame, useVideoConfig} from 'remotion';
import {NoReactInternals} from 'remotion/no-react';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {hexToRgb, Media, resolveSrc, useTheme, vid} from '@arsenal';
import type {Palette} from '@arsenal';

export type View = {x: number; y: number; zoom: number; rot?: number};

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const COMMON = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uRes;
uniform vec2 uTexRes;
uniform vec4 uView;
uniform float uCover;
uniform float uTime;
uniform float uOpacity;
uniform float uCell;
uniform vec3 uInk;
uniform vec3 uBase;
uniform vec3 uPrimary;
uniform vec3 uAccent;
float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
mat2 rot(float a){ float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
// one px of the drawing: 2x art carries its lines at twice the size
vec2 ink1(){ return (uTexRes.y > 2000.0 ? 2.0 : 1.0) / uTexRes; }
vec2 srcUv(vec2 uv){
  float ra = uRes.x / uRes.y, ta = uTexRes.x / max(uTexRes.y, 1.0);
  vec2 p = uv - 0.5;
  p.x *= ra;
  p = rot(uView.w) * p / max(uView.z, 0.0001);
  p.x /= ra;
  p -= uView.xy;
  vec2 s = vec2(1.0);
  if (uCover > 0.5) { if (ra > ta) s.y = ta / ra; else s.x = ra / ta; }
  else { if (ra > ta) s.x = ra / ta; else s.y = ta / ra; }
  return p * s + 0.5;
}
vec4 at(sampler2D t, vec2 s){
  if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0) return vec4(0.0);
  return texture2D(t, vec2(s.x, 1.0 - s.y));
}
// distance to the nearest dot centre of a rotated screen: 0 in the centre, 1 in the corner of the cell
float dots(vec2 px, float cell, float ang){ vec2 q = rot(ang) * px / cell; return length(fract(q) - 0.5) * 1.4142; }
// lightness to palette: ink, deep teal, sonar teal, pale teal, fog
vec3 ramp(float l){
  vec3 c = mix(uInk, mix(uInk, uPrimary, 0.5), smoothstep(0.03, 0.24, l));
  c = mix(c, uPrimary, smoothstep(0.2, 0.46, l));
  c = mix(c, mix(uPrimary, uBase, 0.6), smoothstep(0.42, 0.72, l));
  return mix(c, uBase, smoothstep(0.7, 0.95, l));
}
`;

const HERO_FRAG =
  COMMON +
  /* glsl */ `
uniform sampler2D uDepth;
uniform vec3 uLamp;       // source uv of the lamp, z = height above the relief (source-height units)
uniform float uLampAmt;
uniform float uLampR;
uniform vec2 uKeyDir;     // where the key light comes from, picture plane, y down
uniform float uKeyAmt;
uniform float uRim;       // rim width, screen px
uniform float uShade;
uniform float uDeep;
uniform float uGrade;
uniform float uSway;      // source px
uniform vec2 uSwing;
uniform vec4 uFlat;       // rgb + amount: flat colour (cast shadows, overprints)
float dep(vec2 s){ return at(uDepth, s).r; }
// alpha averaged over a few screen px: irons out the nicks of the cut-out edge
float soft(vec2 s, float k){
  vec2 e = 2.2 * k / uTexRes;
  return (at(uTex, s).a * 2.0 + at(uTex, s + vec2(e.x, 0.0)).a + at(uTex, s - vec2(e.x, 0.0)).a + at(uTex, s + vec2(0.0, e.y)).a + at(uTex, s - vec2(0.0, e.y)).a) / 6.0;
}
// how solid the figure is around a point: ribbons and hoses are thin, the suit is not
float thick(vec2 s, float ta){
  float m = dep(s);
  for (int i = 0; i < 10; i++) {
    float a = 6.28318 * float(i) / 10.0;
    vec2 d = vec2(cos(a) / ta, sin(a));
    m = max(m, max(dep(s + d * 0.03), dep(s + d * 0.062)));
  }
  return m;
}
void main(){
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  vec2 s = srcUv(uv);
  float ta = uTexRes.x / max(uTexRes.y, 1.0);
  vec2 q = s + uSwing * (dep(s) - 0.35);
  if (uSway > 0.01) {
    float loose = 1.0 - smoothstep(0.4, 0.6, thick(s, ta));
    vec2 sw = vec2(sin(s.y * 12.0 - uTime * 2.4) + 0.45 * sin(s.y * 26.0 - uTime * 4.1 + s.x * 5.0), 0.5 * sin(s.x * 10.0 + uTime * 1.9));
    q += sw * vec2(1.0 / ta, 1.0) * loose * uSway / 1536.0;
  }
  vec4 c = at(uTex, q);
  if (c.a < 0.004) discard;
  vec2 px = uv * uRes;
  float l = luma(c.rgb);
  float glass = smoothstep(0.1, 0.28, c.r - c.b);
  vec3 col = mix(c.rgb, ramp(l), uGrade * (1.0 - glass));
  col = mix(col, uAccent * (0.35 + 0.75 * l), glass * uGrade);
  vec2 e = 7.0 * ink1();
  vec2 g = vec2(dep(q + vec2(e.x, 0.0)) - dep(q - vec2(e.x, 0.0)), dep(q + vec2(0.0, e.y)) - dep(q - vec2(0.0, e.y)));
  vec3 n = normalize(vec3(-g, 0.085));
  float dt = dots(px, uCell, 0.5236);
  // core shadow on the side away from the key
  float away = max(dot(n.xy, -uKeyDir), 0.0) * uShade;
  col = mix(col, mix(uInk, col, 0.28), smoothstep(0.2, 0.75, away));
  col = mix(col, uInk, uDeep * smoothstep(0.42, 0.98, q.y));
  // the lantern: printed light, dots that close up toward the lamp. Only painted planes take it; drawn lines and cel
  // shadows stay in the ink family, otherwise the lime goes khaki on the dark suit
  vec2 tl = (uLamp.xy - q) * vec2(ta, 1.0);
  float dist = length(tl);
  vec3 ld = normalize(vec3(tl, uLamp.z));
  float I = max(dot(n, ld), 0.0) / (1.0 + pow(dist / max(uLampR, 0.001), 3.0)) * uLampAmt;
  float lit = smoothstep(dt - 0.1, dt + 0.1, (I - 0.4) * 1.5);
  vec3 plate = mix(uInk, uAccent, smoothstep(0.14, 0.34, l));   // steep: nothing sits between black and clean lime
  plate = mix(plate, uBase, 0.35 * smoothstep(0.66, 0.92, l));
  col = mix(col, plate, lit * smoothstep(0.1, 0.2, l) * (1.0 - glass));
  // key rim, cut from the cutout's own alpha: one line of even weight, uRim screen px wide, just inside the ink contour,
  // only where the outline faces the key
  float px1 = uTexRes.y / (uRes.y * max(uView.z, 0.0001));       // source px per screen px
  vec2 kd = normalize(uKeyDir) / uTexRes * px1;
  float gone = 1.0 - soft(q + kd * (uRim + 2.5), px1);
  float skin = 1.0 - soft(q + kd * 2.5, px1);
  float line = smoothstep(0.42, 0.62, gone) * (1.0 - smoothstep(0.38, 0.62, skin)) * smoothstep(0.5, 1.0, c.a);
  col = mix(col, uBase, line * uKeyAmt);
  col = mix(col, uFlat.rgb, uFlat.a);
  gl_FragColor = vec4(col, c.a * uOpacity);
}`;

const CLIP_FRAG =
  COMMON +
  /* glsl */ `
uniform int uMode;        // 0 grade, 1 key, 2 plate, 3 engrave, 4 benday, 5 ascii
uniform float uLime;      // 0..1 how much of the yellow-green light survives
uniform float uLimeT;     // threshold on r - b
uniform float uGain;
uniform float uGamma;
uniform vec2 uKeyLo;      // key range on lightness
uniform vec3 uGround;
uniform float uFill;
uniform float uLocal;     // ascii: how far a cell is pushed off the mean of its neighbourhood
float light(vec2 s){ return pow(clamp(luma(at(uTex, s).rgb) * uGain, 0.0, 1.0), uGamma); }
float paper(vec2 s){ return mix(1.0, light(s), at(uTex, s).a); }
// one screen of round dots: coverage of the tone sampled at the centre of the dot
float screen1(vec2 px, float cell, float ang, float lo, float hi){
  vec2 q = rot(ang) * px / cell;
  vec2 id = floor(q) + 0.5;
  float t = paper(srcUv((rot(-ang) * id * cell) / uRes));
  float r = sqrt(clamp((hi - t) / (hi - lo), 0.0, 1.0)) * 0.76;
  return (1.0 - smoothstep(r - 0.07, r + 0.07, length(q - id))) * step(0.06, r);
}
float glyph(int n, vec2 p){
  p = floor(p * vec2(4.0, -4.0) + 2.5);
  if (clamp(p.x, 0.0, 4.0) == p.x && clamp(p.y, 0.0, 4.0) == p.y) {
    int a = int(p.x + 5.0 * p.y + 0.5);
    if (((n >> a) & 1) == 1) return 1.0;
  }
  return 0.0;
}
float edges(vec2 s){
  vec2 e = 1.5 * ink1();
  float gx = paper(s + vec2(e.x, 0.0)) - paper(s - vec2(e.x, 0.0));
  float gy = paper(s + vec2(0.0, e.y)) - paper(s - vec2(0.0, e.y));
  return length(vec2(gx, gy));
}
void main(){
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  vec2 s = srcUv(uv);
  vec4 c = at(uTex, s);
  vec2 px = uv * uRes;
  float l = pow(clamp(luma(c.rgb) * uGain, 0.0, 1.0), uGamma);
  float lime = smoothstep(uLimeT, uLimeT + 0.16, c.r - c.b) * uLime;
  if (uMode <= 1) {
    vec3 hot = mix(uInk, uAccent, smoothstep(0.04, 0.66, l));
    hot = mix(hot, mix(uAccent, uBase, 0.5), smoothstep(0.78, 1.0, l));
    vec3 col = mix(ramp(l), hot, lime);
    float a = uMode == 1 ? smoothstep(uKeyLo.x, uKeyLo.y, max(l, lime * (l + 0.18))) : 1.0;
    gl_FragColor = vec4(col, a * c.a * uOpacity);
    return;
  }
  if (uMode == 2) {
    vec2 e = 1.6 * ink1();
    float gx = light(s + vec2(e.x, 0.0)) - light(s - vec2(e.x, 0.0));
    float gy = light(s + vec2(0.0, e.y)) - light(s - vec2(0.0, e.y));
    float ed = length(vec2(gx, gy));
    float dt = dots(px, uCell, 0.7854);
    vec3 col = uBase;
    col = mix(col, uPrimary, smoothstep(dt - 0.1, dt + 0.1, smoothstep(0.13, 0.5, l) * 1.2));
    col = mix(col, uInk, smoothstep(0.52, 0.62, l));
    col = mix(col, uInk, smoothstep(0.1, 0.22, ed) * 0.92);
    gl_FragColor = vec4(col, c.a * uOpacity);
    return;
  }
  if (uMode == 4) {
    // Ben-Day with exposure: teal screen for the mid tones, ink screen for the shadows, solid blacks and drawn lines
    float t = paper(s);
    vec3 col = uBase;
    col = mix(col, uPrimary, screen1(px, uCell, 0.5236, 0.34, 0.84));
    col = mix(col, uInk, screen1(px, uCell, 1.309, 0.1, 0.4));
    col = mix(col, uInk, 1.0 - smoothstep(0.1, 0.15, t));
    col = mix(col, uInk, smoothstep(0.12, 0.26, edges(s)) * 0.9);
    gl_FragColor = vec4(col, mix(c.a, 1.0, uFill) * uOpacity);
    return;
  }
  if (uMode == 5) {
    // ASCII with exposure: the figure is knocked out in the ground colour, glyphs carry the light
    vec2 cs = vec2(uCell, uCell * 1.25);
    vec2 id = floor(px / cs);
    vec2 cu = srcUv((id + 0.5) * cs / uRes);
    float ca = at(uTex, cu).a;
    float L = light(cu);
    if (uLocal > 0.0) {
      // a face is a dozen cells wide: the thin ink of eyes, brows and mouth wins its cell, then the cell is compared with
      // its surroundings, so the features survive any exposure
      float mn = L, av = L, ar = 0.0;
      for (int j = 0; j < 8; j++) {
        float a = 0.7854 * float(j);
        vec2 o = vec2(cos(a), sin(a));
        float q = light(srcUv((id + 0.5 + o * 0.42) * cs / uRes));
        mn = min(mn, q);
        av += q;
        ar += light(srcUv((id + 0.5 + o * 3.4) * cs / uRes)) / 8.0;
      }
      L = mix(av / 9.0, mn, 0.45);
      L += (L - ar) * uLocal;
    }
    float lv = clamp(L + (hash(id + floor(uTime * 10.0)) - 0.5) * 0.08, 0.0, 1.0);
    int n = 4096;
    if (lv > 0.12) n = 65600;
    if (lv > 0.22) n = 332772;
    if (lv > 0.33) n = 15255086;
    if (lv > 0.45) n = 23385164;
    if (lv > 0.58) n = 15252014;
    if (lv > 0.7) n = 13199452;
    if (lv > 0.83) n = 11512810;
    float g = glyph(n, (fract(px / cs) - 0.5) * 1.3) * step(0.05, lv) * step(0.5, ca);
    vec3 fg = mix(uPrimary, uBase, smoothstep(0.34, 0.78, lv));
    vec3 col = mix(mix(uGround, fg, smoothstep(0.5, 1.0, lv) * 0.22 * ca), fg, g);
    gl_FragColor = vec4(col, mix(max(c.a, g), 1.0, uFill) * uOpacity);
    return;
  }
  // engraved relief: ruled lines that swell with the light and climb over it
  vec2 b = 5.0 * ink1();
  float a4 = at(uTex, s).a;
  float ll = (light(s) * 2.0 + light(s + vec2(b.x, 0.0)) + light(s - vec2(b.x, 0.0)) + light(s + vec2(0.0, b.y)) + light(s - vec2(0.0, b.y))) / 6.0;
  float yy = px.y + ll * uCell * 2.6;
  float d = abs(fract(yy / uCell) - 0.5) * 2.0;
  float th = mix(0.06, 0.94, smoothstep(0.04, 0.9, ll));
  float ln = 1.0 - smoothstep(th - 0.14, th + 0.14, d);
  vec3 fg = mix(mix(uPrimary, uBase, smoothstep(0.25, 0.7, ll)), uAccent, lime);
  gl_FragColor = vec4(mix(uGround, fg, ln), mix(a4, 1.0, uFill) * uOpacity);
}`;

type U = Record<string, {value: unknown}>;
type Vals = Record<string, number | readonly number[]>;

const put = (u: U, vals: Vals) => {
  for (const k of Object.keys(vals)) {
    const v = vals[k];
    if (!u[k]) u[k] = {value: null};
    if (typeof v === 'number') u[k].value = v;
    else {
      const cur = u[k].value as {set?: (...n: number[]) => void; n?: number} | null;
      if (cur && cur.set) cur.set(...v);
      else u[k].value = v.length === 2 ? new THREE.Vector2(...(v as [number, number])) : v.length === 3 ? new THREE.Vector3(...(v as [number, number, number])) : new THREE.Vector4(...(v as [number, number, number, number]));
    }
  }
};

/** Loads every texture of the frame before releasing the render, then draws once: a frame can never show the previous picture. */
const Plane: React.FC<{urls: Record<string, string>; mip: boolean; uniforms: U; frag: string}> = ({urls, mip, uniforms, frag}) => {
  const advance = useThree((s) => s.advance);
  const mesh = useRef<THREE.Mesh>(null);
  const ready = useRef(false);
  const mat = useMemo(() => new THREE.ShaderMaterial({vertexShader: VERT, fragmentShader: frag, uniforms: uniforms as never, transparent: true, depthTest: false, depthWrite: false}), [uniforms, frag]);
  const key = Object.keys(urls).map((k) => `${k}=${urls[k]}`).join('|');
  useLayoutEffect(() => {
    const h = delayRender(`act3 fx ${key.slice(-70)}`);
    let dead = false;
    const names = Object.keys(urls);
    Promise.all(names.map((n) => new THREE.TextureLoader().loadAsync(urls[n])))
      .then((ts) => {
        if (dead) {
          ts.forEach((t) => t.dispose());
          return;
        }
        ts.forEach((t, i) => {
          t.colorSpace = THREE.NoColorSpace;
          t.generateMipmaps = mip;
          t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
          t.magFilter = THREE.LinearFilter;
          t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
          t.needsUpdate = true;
          const slot = (uniforms[names[i]] ??= {value: null});
          const old = slot.value as THREE.Texture | null;
          slot.value = t;
          if (old && old !== t) old.dispose();
          if (names[i] === 'uTex') {
            const im = t.image as {width: number; height: number};
            put(uniforms, {uTexRes: [im.width, im.height]});
          }
        });
        ready.current = true;
        if (mesh.current) mesh.current.visible = true;
        advance(0);
        continueRender(h);
      })
      .catch((err) => cancelRender(err instanceof Error ? err : new Error(`act3 fx: cannot load ${key}`)));
    return () => {
      dead = true;
      continueRender(h);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, uniforms, advance, mip]);
  return (
    <mesh ref={mesh} frustumCulled={false} visible={ready.current}>
      <planeGeometry args={[2, 2]} />
      <primitive object={mat} attach="material" />
    </mesh>
  );
};

const Fx: React.FC<{urls: Record<string, string>; mip?: boolean; vals: Vals; frag: string; style?: React.CSSProperties; palette?: Partial<Palette>}> = ({urls, mip = false, vals, frag, style, palette}) => {
  const {width, height, fps} = useVideoConfig();
  const frame = useCurrentFrame();
  const P = {...useTheme().palette, ...(palette ?? {})};
  const uniforms = useMemo<U>(() => ({uTex: {value: null}, uDepth: {value: null}, uTexRes: {value: new THREE.Vector2(16, 9)}}), []);
  put(uniforms, {uRes: [width, height], uTime: frame / fps, uInk: hexToRgb(P.ink), uBase: hexToRgb(P.base), uPrimary: hexToRgb(P.primary), uAccent: hexToRgb(P.accent), ...vals});
  return (
    <ThreeCanvas width={width} height={height} dpr={1} gl={{alpha: true, antialias: false, premultipliedAlpha: true}} flat linear style={{position: 'absolute', inset: 0, ...style}}>
      <Plane urls={urls} mip={mip} uniforms={uniforms} frag={frag} />
    </ThreeCanvas>
  );
};

const abs = (src: string) => new URL(resolveSrc(src), window.location.href).href;

export type HeroId = 'a' | 'b';
export const LAMP: Record<HeroId, [number, number]> = {a: [0.8683, 0.6672], b: [0.2293, 0.3925]};

export const LitHero: React.FC<{
  hero: HeroId;
  view: View;
  lamp?: number; // 0..1 lantern strength, drive it with the beat
  reach?: number; // source-height units
  lampZ?: number;
  keyFrom?: [number, number]; // unit-ish vector toward the key light, y down
  keyAmt?: number;
  rim?: number; // width of the key rim, screen px
  shade?: number;
  deep?: number; // how far the lower body sinks into the ink
  grade?: number;
  sway?: number; // px at source size
  swing?: [number, number]; // 2.5D turn, source fractions at full depth
  cell?: number;
  flat?: string | null; // paint the whole figure one colour (hard cast shadow)
  opacity?: number;
  style?: React.CSSProperties;
  palette?: Partial<Palette>;
}> = ({hero, view, lamp = 0.8, reach = 0.26, lampZ = 0.1, keyFrom = [0.75, -0.66], keyAmt = 0.9, rim = 5.5, shade = 0.8, deep = 0, grade = 0.7, sway = 0, swing = [0, 0], cell = 7, flat = null, opacity = 1, style, palette}) => {
  const src = `hero_${hero}.png`;
  return (
    <Fx
      urls={{uTex: abs(src), uDepth: abs(`${src}.depth.png`)}}
      mip
      frag={HERO_FRAG}
      style={style}
      palette={palette}
      vals={{
        uView: [view.x, view.y, view.zoom, view.rot ?? 0],
        uCover: 0,
        uOpacity: opacity,
        uCell: cell,
        uLamp: [LAMP[hero][0], LAMP[hero][1], lampZ],
        uLampAmt: lamp,
        uLampR: reach,
        uKeyDir: keyFrom,
        uKeyAmt: keyAmt,
        uRim: rim,
        uShade: shade,
        uDeep: deep,
        uGrade: grade,
        uSway: sway,
        uSwing: swing,
        uFlat: flat ? [...hexToRgb(flat), 1] : [0, 0, 0, 0],
      }}
    />
  );
};

const MODES = {grade: 0, key: 1, plate: 2, engrave: 3, benday: 4, ascii: 5};
export const ClipFx: React.FC<{
  clip?: string; // file in public/
  at?: number; // source frame to show (already eased / remapped by the caller)
  image?: string; // a still (cutout) instead of a clip: contained, transparent ground
  mode?: keyof typeof MODES;
  view?: View;
  lime?: number;
  limeT?: number;
  gain?: number;
  gamma?: number;
  keyRange?: [number, number];
  local?: number; // ascii: local contrast, 0.6-1.5 keeps a small face readable
  cell?: number;
  ground?: string;
  opacity?: number;
  style?: React.CSSProperties;
  palette?: Partial<Palette>;
}> = ({clip, at = 0, image, mode = 'grade', view = {x: 0, y: 0, zoom: 1}, lime = 1, limeT = 0.1, gain = 1, gamma = 1, keyRange = [0.46, 0.64], local = 0, cell = 9, ground, opacity = 1, style, palette}) => {
  const {fps} = useVideoConfig();
  const theme = useTheme();
  const n = Math.max(0, Math.round(at));
  if (clip && !getRemotionEnvironment().isRendering) {
    // Studio preview: the plain clip on the right frame (the grade needs the extracted frame of a real render)
    return mode === 'key' ? null : (
      <AbsoluteFill style={style}>
        <Freeze frame={n}>
          <Media source={vid(clip)} />
        </Freeze>
      </AbsoluteFill>
    );
  }
  const url = clip ? NoReactInternals.getOffthreadVideoSource({src: abs(clip), currentTime: n / fps, transparent: false, toneMapped: true}) : abs(image ?? '');
  return (
    <Fx
      urls={{uTex: url}}
      mip={!clip}
      frag={CLIP_FRAG}
      style={style}
      palette={palette}
      vals={{
        uView: [view.x, view.y, view.zoom, view.rot ?? 0],
        uCover: clip ? 1 : 0,
        uOpacity: opacity,
        uCell: cell,
        uMode: MODES[mode],
        uLime: lime,
        uLimeT: limeT,
        uGain: gain,
        uGamma: gamma,
        uKeyLo: keyRange,
        uGround: hexToRgb(ground ?? theme.palette.ink),
        uFill: clip ? 1 : 0,
        uLocal: local,
      }}
    />
  );
};
