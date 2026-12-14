// One master fragment shader holds every style, so a lens, a flash cutter and a full-frame
// treatment are the same program with different uniforms (cheap to switch on a beat).
// All styles are deterministic: the only time input is uTime, which callers derive from
// useCurrentFrame() / fps.

export const STYLE = {
  none: 0,
  benday: 1, // comic halftone dots
  ascii: 2, // ASCII matrix
  blueprint: 3, // engineering blueprint: edge lines + grid on a flat ground
  hatch: 4, // comic cross-hatching + ink outline
  stencil: 5, // 3-level duotone stencil / screen print
  glitch: 6, // duotone datamosh: block shifts + channel split
  crt: 7, // CRT: scanlines, mask, chromatic aberration, barrel
  pixel: 8, // 8-bit: big pixels, 4-colour palette, ordered dither
  film: 9, // 35mm: grain, gate weave, halation, scratches
  thermal: 10, // gradient map through the 3+1 palette
  lineart: 11, // clean ink line drawing on paper
  riso: 12, // two-ink risograph with misregistration
  silhouette: 13, // flat silhouette inversion (alpha / luma key)
} as const;
export type StyleName = keyof typeof STYLE;
export const STYLE_NAMES = Object.keys(STYLE) as StyleName[];

export const MASK = {full: 0, ellipse: 1, band: 2, rect: 3} as const;

export const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

export const fragmentShader = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uRes;        // output size in px
uniform vec2 uTexRes;     // source size in px
uniform float uTime;
uniform float uSeed;
uniform int uStyle;
uniform float uScale;     // cell size in px at 1080p for dots / chars / pixels / hatch
uniform float uAmount;    // 0..1 style strength
uniform vec3 uInk;        // palette.ink
uniform vec3 uBase;       // palette.base
uniform vec3 uPrimary;    // palette.primary
uniform vec3 uAccent;     // palette.accent
uniform int uMask;        // lens shape
uniform vec4 uMaskBox;    // cx, cy, rx, ry in 0..1 of the frame (y down)
uniform float uMaskAngle; // radians
uniform float uFeather;   // 0..1
uniform float uInvert;    // 1 = style outside the lens
uniform float uRing;      // lens outline width in px (0 = none)
uniform float uOutside;   // 1 = show the untouched source outside the lens, 0 = transparent
uniform float uCover;     // 1 = cover, 0 = contain
uniform vec4 uView;       // source pan/zoom: offset.xy, scale, rotation
uniform float uRadial;    // radial blur amount 0..1 (applied to the source before styling)
uniform vec2 uCenter;     // radial blur / zoom centre
uniform float uChroma;    // plate slip in px (primary / base ghosts)
uniform float uLinear;    // 1 = source is linear (FBO scene), convert to sRGB
uniform float uFill;      // 1 = fill transparent source areas with the style ground
uniform float uOpacity;
uniform float uGain;      // exposure of the source before the style (1 = as it is)
uniform float uGamma;     // < 1 lifts the mid-tones
uniform vec3 uRingCol;    // lens outline colour

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32 + uSeed); return fract(p.x * p.y); }
float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
mat2 rot(float a){ float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }

vec2 srcUv(vec2 uv){
  // frame uv -> source uv with cover/contain and the view transform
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
vec4 fetchRaw(vec2 uv){
  vec2 s = srcUv(uv);
  if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0) return vec4(0.0);
  vec4 c = texture2D(uTex, vec2(s.x, 1.0 - s.y));
  if (uLinear > 0.5) c.rgb = pow(max(c.rgb, 0.0), vec3(1.0 / 2.2));
  return c;
}
vec4 fetch(vec2 uv){
  vec4 c = fetchRaw(uv);
  if (uGain != 1.0 || uGamma != 1.0) c.rgb = pow(clamp(c.rgb * uGain, 0.0, 1.0), vec3(uGamma));
  return c;
}
vec4 src(vec2 uv){
  if (uRadial < 0.001 && uChroma < 0.01) return fetch(uv);
  vec4 acc = vec4(0.0);
  vec2 dir = uv - uCenter;
  vec2 o = normalize(dir + 1e-5) * uChroma / uRes; // plate slip, away from the centre
  float la = 0.0, lb = 0.0;
  if (uRadial >= 0.001) {
    const int N = 18;
    for (int i = 0; i < N; i++) {
      float t = (float(i) + hash(uv * uRes + float(i))) / float(N);
      vec2 q = uv - dir * t * uRadial * 0.35;
      acc += fetch(q);
      // the plates are blurred with the picture: compared with a sharp copy they print its outlines as ghosts
      if (uChroma >= 0.01) { la += luma(fetch(q + o).rgb); lb += luma(fetch(q - o).rgb); }
    }
    acc /= float(N); la /= float(N); lb /= float(N);
  } else {
    acc = fetch(uv);
    if (uChroma >= 0.01) { la = luma(fetch(uv + o).rgb); lb = luma(fetch(uv - o).rgb); }
  }
  if (uChroma >= 0.01) {
    // Two plates slipping against the picture, printed in the film's own inks: primary on one side, base on the other.
    // Not the RGB of a broken screen, which drags red and purple into every palette.
    float lc = luma(acc.rgb);
    acc.rgb += uPrimary * max(la - lc, 0.0) * 1.15 + uBase * max(lb - lc, 0.0) * 0.7;
    acc.rgb = mix(acc.rgb, uPrimary * (0.3 + 0.7 * lc), clamp((lc - la) * 0.95, 0.0, 1.0));
  }
  return acc;
}
float sobel(vec2 uv, float px){
  vec2 e = px / uRes;
  float tl = luma(src(uv + vec2(-e.x, -e.y)).rgb), t = luma(src(uv + vec2(0.0, -e.y)).rgb), tr = luma(src(uv + vec2(e.x, -e.y)).rgb);
  float l = luma(src(uv + vec2(-e.x, 0.0)).rgb), r = luma(src(uv + vec2(e.x, 0.0)).rgb);
  float bl = luma(src(uv + vec2(-e.x, e.y)).rgb), b = luma(src(uv + vec2(0.0, e.y)).rgb), br = luma(src(uv + vec2(e.x, e.y)).rgb);
  float gx = -tl - 2.0 * l - bl + tr + 2.0 * r + br;
  float gy = -tl - 2.0 * t - tr + bl + 2.0 * b + br;
  return length(vec2(gx, gy));
}
float alphaEdge(vec2 uv, float px){
  vec2 e = px / uRes;
  float a = src(uv).a;
  float m = min(min(src(uv + vec2(e.x, 0.0)).a, src(uv - vec2(e.x, 0.0)).a), min(src(uv + vec2(0.0, e.y)).a, src(uv - vec2(0.0, e.y)).a));
  return clamp(a - m, 0.0, 1.0);
}
// Lightness on paper, averaged over about r source px. Threshold styles must see the drawing, not the paper grain of
// the source: on a close face raw luma turns the skin into speckles.
float softL(vec2 uv, float r){
  float sp = length((srcUv(uv + vec2(1.0 / uRes.x, 0.0)) - srcUv(uv)) * uTexRes); // source px per frame px
  r *= uTexRes.y > 2000.0 ? 2.0 : 1.0;                                            // 2x art carries its grain at twice the size
  vec2 e = max(r / max(sp, 0.0001), 1.0) / uRes;
  float acc = 0.0, w = 0.0;
  for (int j = -2; j <= 2; j++)
    for (int i = -2; i <= 2; i++) {
      vec2 o = vec2(float(i), float(j)) * 0.5;
      float g = exp(-dot(o, o) * 1.4);
      vec4 c = src(uv + o * e);
      acc += mix(1.0, luma(c.rgb), c.a) * g;
      w += g;
    }
  return acc / w;
}
float glyph(int n, vec2 p){
  p = floor(p * vec2(4.0, -4.0) + 2.5);
  if (clamp(p.x, 0.0, 4.0) == p.x && clamp(p.y, 0.0, 4.0) == p.y) {
    int a = int(p.x + 5.0 * p.y + 0.5);
    if (((n >> a) & 1) == 1) return 1.0;
  }
  return 0.0;
}
float bayer4(vec2 p){
  vec2 f = floor(mod(p, 4.0));
  int i = int(f.x) + int(f.y) * 4;
  int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(m[i]) + 0.5) / 16.0;
}

// Every style returns rgb in .rgb and a "ground coverage" in .a (1 = the style paints an opaque ground).
vec4 styled(vec2 uv, vec4 base){
  float k = uRes.y / 1080.0;
  float cell = max(2.0, uScale * k);
  vec2 px = uv * uRes;
  float l = luma(base.rgb);
  if (uStyle == 1) { // Ben-Day dots
    vec2 q = rot(0.5236) * px / cell;
    vec2 id = floor(q) + 0.5;
    vec2 cuv = (rot(-0.5236) * id * cell) / uRes;
    vec4 c = src(cuv);
    float lv = mix(1.0, luma(c.rgb), c.a);
    float rad = sqrt(1.0 - lv) * 0.72;
    float d = length(q - id);
    float dotm = 1.0 - smoothstep(rad - 0.08, rad + 0.08, d);
    vec3 col = mix(uBase, uInk, dotm);
    float mid = smoothstep(0.35, 0.4, lv) * (1.0 - smoothstep(0.6, 0.65, lv));
    col = mix(col, mix(uPrimary, uInk, dotm), mid * 0.9 * c.a);
    return vec4(col, 1.0);
  }
  if (uStyle == 2) { // ASCII matrix
    vec2 cs = vec2(cell, cell * 1.25);
    vec2 id = floor(px / cs);
    vec4 c = src((id + 0.5) * cs / uRes);
    float lv = luma(c.rgb) * c.a;
    float flick = hash(id + floor(uTime * 12.0));
    lv = clamp(lv + (flick - 0.5) * 0.12, 0.0, 1.0);
    int n = 4096;
    if (lv > 0.14) n = 65600;
    if (lv > 0.26) n = 332772;
    if (lv > 0.38) n = 15255086;
    if (lv > 0.5) n = 23385164;
    if (lv > 0.62) n = 15252014;
    if (lv > 0.74) n = 13199452;
    if (lv > 0.86) n = 11512810;
    vec2 p = fract(px / cs) - 0.5;
    float g = glyph(n, p * 1.3);
    vec3 fg = mix(uPrimary, uBase, smoothstep(0.55, 0.95, lv));
    if (flick > 0.985) fg = uAccent;
    return vec4(mix(uInk, fg, g * step(0.05, lv)), 1.0);
  }
  if (uStyle == 3) { // blueprint
    float e = smoothstep(0.18, 0.5, sobel(uv, 1.5 * k)) + alphaEdge(uv, 2.0 * k);
    vec2 g = abs(fract(px / (cell * 4.0)) - 0.5);
    float grid = 1.0 - smoothstep(0.0, 0.03, min(g.x, g.y));
    vec2 g2 = abs(fract(px / (cell * 20.0)) - 0.5);
    float grid2 = 1.0 - smoothstep(0.0, 0.012, min(g2.x, g2.y));
    vec3 ground = mix(uPrimary, uInk, 0.35);
    vec3 col = mix(ground, uBase, grid * 0.14 + grid2 * 0.3);
    float hat = step(0.5, fract((px.x + px.y) / (cell * 0.9))) * (1.0 - smoothstep(0.25, 0.55, l)) * base.a;
    col = mix(col, uBase, hat * 0.28);
    col = mix(col, uBase, clamp(e, 0.0, 1.0));
    return vec4(col, 1.0);
  }
  if (uStyle == 4) { // comic hatching
    float e = smoothstep(0.22, 0.5, sobel(uv, 1.6 * k)) + alphaEdge(uv, 2.5 * k);
    float lv = mix(1.0, l, base.a);
    float w = cell * 0.9;
    float h1 = step(0.55, fract((px.x + px.y) / w)) * step(lv, 0.72);
    float h2 = step(0.55, fract((px.x - px.y) / w)) * step(lv, 0.48);
    float h3 = step(0.4, fract(px.y / (w * 0.7))) * step(lv, 0.28);
    float ink = clamp(max(max(h1, h2), max(h3, step(lv, 0.12))) + e, 0.0, 1.0);
    vec3 paper = uBase * (0.96 + 0.04 * hash(floor(px / 2.0)));
    vec3 col = mix(paper, uInk, ink);
    col = mix(col, uPrimary, step(0.72, lv) * step(lv, 0.8) * base.a * 0.0);
    return vec4(col, 1.0);
  }
  if (uStyle == 5) { // stencil: three flat levels, plus the drawing's own dark lines
    // detail that stands out from its surroundings stays, light or dark; anything fainter is paper grain and is flattened
    float wide = softL(uv, 8.0);
    float d = softL(uv, 1.2) - wide;
    float n = (hash(floor(px / (1.5 * k))) - 0.5) * 0.02;
    float lv = wide + sign(d) * max(abs(d) - 0.045, 0.0) * 1.15 + n;
    float w = 0.012;
    vec3 col = mix(uInk, uPrimary, smoothstep(0.33 - w, 0.33 + w, lv));
    col = mix(col, uBase, smoothstep(0.62 - w, 0.62 + w, lv));
    col = mix(col, uInk, smoothstep(0.05, 0.1, -d));
    return vec4(col, 1.0);
  }
  if (uStyle == 6) { // glitch
    float t = floor(uTime * 15.0);
    float row = floor(uv.y * (1080.0 / max(cell * 3.0, 6.0)));
    float h = hash(vec2(row, t));
    float sh = (h > 0.72 ? (hash(vec2(row + 3.0, t)) - 0.5) * 0.22 : 0.0) * uAmount;
    vec2 blk = floor(uv * vec2(9.0, 6.0));
    if (hash(blk + t) > 0.9) sh += (hash(blk - t) - 0.5) * 0.12 * uAmount;
    vec2 u = vec2(uv.x + sh, uv.y);
    float r = luma(src(u + vec2(0.012 * uAmount, 0.0)).rgb);
    float g = luma(src(u).rgb);
    float b = luma(src(u - vec2(0.012 * uAmount, 0.0)).rgb);
    float a = max(src(u).a, base.a);
    vec3 col = mix(uInk, uPrimary, g);
    col = mix(col, uBase, smoothstep(0.7, 0.95, g));
    col += (r - g) * uAccent * 1.4 - (b - g) * uPrimary * 0.6;
    col *= 0.85 + 0.15 * step(0.5, fract(px.y / (3.0 * k)));
    return vec4(col, mix(a, 1.0, uFill));
  }
  if (uStyle == 7) { // CRT
    vec2 c = uv - 0.5;
    vec2 u = uv + c * dot(c, c) * 0.12;
    float off = (1.5 + 3.0 * uAmount) / uRes.x;
    vec4 m = src(u);
    vec3 col = vec3(src(u + vec2(off, 0.0)).r, m.g, src(u - vec2(off, 0.0)).b);
    col *= 0.78 + 0.22 * sin(px.y * 3.14159 / max(1.5 * k, 1.0));
    float tri = mod(floor(px.x / max(k, 1.0)), 3.0);
    col *= mix(vec3(1.0), vec3(tri == 0.0 ? 1.15 : 0.9, tri == 1.0 ? 1.15 : 0.9, tri == 2.0 ? 1.15 : 0.9), 0.5);
    col *= 1.0 - dot(c, c) * 0.9;
    col += 0.05 * hash(px + uTime * 60.0);
    return vec4(col, m.a);
  }
  if (uStyle == 8) { // 8-bit pixels
    vec2 id = floor(px / cell);
    vec4 c = src((id + 0.5) * cell / uRes);
    float lv = luma(c.rgb) + (bayer4(id) - 0.5) * 0.3;
    vec3 col = lv < 0.28 ? uInk : (lv < 0.52 ? uPrimary : (lv < 0.8 ? uAccent : uBase));
    vec2 f = fract(px / cell);
    col *= 1.0 - 0.18 * step(0.9, max(f.x, f.y));
    return vec4(col, step(0.5, c.a));
  }
  if (uStyle == 9) { // 35mm film
    vec2 weave = vec2(hash(vec2(floor(uTime * 24.0), 1.0)) - 0.5, hash(vec2(floor(uTime * 24.0), 2.0)) - 0.5) * 0.0025;
    vec4 c = src(uv + weave);
    vec3 col = c.rgb;
    vec3 halo = max(src(uv + weave + vec2(3.0, 0.0) / uRes).rgb - 0.7, 0.0) + max(src(uv + weave - vec2(3.0, 2.0) / uRes).rgb - 0.7, 0.0);
    col += halo * vec3(1.0, 0.35, 0.2) * 0.8;
    float lv = luma(col);
    col = mix(col, vec3(lv) * vec3(1.06, 1.0, 0.9), 0.25);
    col = pow(col, vec3(1.08)) * 1.05;
    float gr = hash(px / (1.6 * k) + floor(uTime * 24.0) * 7.0) - 0.5;
    col += gr * 0.16 * (1.0 - lv * 0.5);
    float sx = hash(vec2(floor(uTime * 24.0), 9.0));
    col += (1.0 - smoothstep(0.0, 0.0012, abs(uv.x - sx))) * step(0.82, hash(vec2(floor(uTime * 24.0), 4.0))) * 0.35;
    vec2 v = uv - 0.5;
    col *= 1.0 - dot(v, v) * 1.1;
    return vec4(col, c.a);
  }
  if (uStyle == 10) { // gradient map
    float lv = l;
    vec3 col = mix(uInk, uPrimary, smoothstep(0.0, 0.45, lv));
    col = mix(col, uAccent, smoothstep(0.45, 0.75, lv));
    col = mix(col, uBase, smoothstep(0.75, 1.0, lv));
    return vec4(col, base.a);
  }
  if (uStyle == 11) { // line art
    float e = smoothstep(0.12, 0.38, sobel(uv, 1.2 * k)) + alphaEdge(uv, 2.0 * k);
    vec3 col = mix(uBase, uInk, clamp(e, 0.0, 1.0));
    col = mix(col, uPrimary, (1.0 - smoothstep(0.2, 0.3, softL(uv, 4.0))) * base.a * 0.85 * (1.0 - clamp(e, 0.0, 1.0)));
    return vec4(col, 1.0);
  }
  if (uStyle == 12) { // risograph
    vec2 o = vec2(5.0, -3.0) * k / uRes;
    vec4 c1 = src(uv + o), c2 = src(uv - o);
    float a1 = 1.0 - mix(1.0, luma(c1.rgb), c1.a);
    float a2 = 1.0 - mix(1.0, luma(c2.rgb), c2.a);
    float g1 = hash(floor(px / (1.4 * k)));
    float g2 = hash(floor(px / (1.4 * k)) + 31.0);
    a1 = smoothstep(0.25, 0.75, a1 + (g1 - 0.5) * 0.5);
    a2 = smoothstep(0.45, 0.9, a2 + (g2 - 0.5) * 0.5);
    vec3 col = uBase;
    col *= mix(vec3(1.0), uPrimary, a1 * 0.92);
    col *= mix(vec3(1.0), uInk, a2 * 0.9); // pure ink: any accent in this plate turns the darks olive
    return vec4(col, 1.0);
  }
  if (uStyle == 13) { // silhouette inversion
    float key = base.a < 0.999 ? base.a : 1.0 - smoothstep(0.35, 0.5, l);
    float e = alphaEdge(uv, 3.0 * k);
    vec3 col = mix(uBase, uInk, key);
    col = mix(col, uPrimary, e);
    return vec4(col, 1.0);
  }
  return base;
}

float lensMask(vec2 uv, out float ring){
  ring = 0.0;
  if (uMask == 0) return 1.0;
  float ra = uRes.x / uRes.y;
  vec2 p = uv - uMaskBox.xy;
  p.x *= ra;
  p = rot(uMaskAngle) * p;
  vec2 r = vec2(uMaskBox.z * ra, uMaskBox.w);
  float d; // signed distance, in units of frame height
  if (uMask == 1) { float kk = length(p / r); d = (kk - 1.0) * min(r.x, r.y); }
  else if (uMask == 2) { d = abs(p.y) - r.y; }
  else { vec2 q = abs(p) - r; d = max(q.x, q.y); }
  float f = max(uFeather * 0.2, 0.75 / uRes.y);
  float m = 1.0 - smoothstep(-f, f, d);
  float rw = uRing / uRes.y;
  ring = uRing > 0.0 ? 1.0 - smoothstep(rw * 0.5, rw * 0.5 + 1.5 / uRes.y, abs(d)) : 0.0;
  return m;
}

void main(){
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y); // y down, like the DOM
  vec4 base = src(uv);
  vec4 st = uStyle == 0 ? base : styled(uv, base);
  // keep the cutout's alpha unless the caller asks the style to paint its own ground
  float stA = mix(base.a, max(base.a, st.a), uFill);
  if (uStyle == 6 || uStyle == 7 || uStyle == 8 || uStyle == 9 || uStyle == 10) stA = mix(st.a, 1.0, uFill * step(0.5, float(uStyle != 8)));
  vec3 stRgb = mix(base.rgb, st.rgb, uStyle == 0 ? 1.0 : clamp(uAmount + step(0.5, float(uStyle == 6)), 0.0, 1.0));
  float ring;
  float m = lensMask(uv, ring);
  m = mix(m, 1.0 - m, uInvert);
  vec4 outside = vec4(uGain != 1.0 || uGamma != 1.0 ? fetchRaw(uv).rgb : base.rgb, base.a * uOutside); // exposure belongs to the print
  vec4 col = mix(outside, vec4(stRgb, stA), m);
  col = mix(col, vec4(uRingCol, 1.0), ring);
  gl_FragColor = vec4(col.rgb, col.a * uOpacity);
}`;
