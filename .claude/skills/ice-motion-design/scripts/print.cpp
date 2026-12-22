// HD optical print, SDR BT.709
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
using namespace std;
using B = unsigned char;
static inline float sat(float a) { return min(max(a, 0.f), 1.f); }
static inline int clipi(int v, int w) { return max(0, min(v, w - 1)); }
static inline float smooth(float v) {
  v = sat(v);
  return v * v * (3.f - 2.f * v);
}
static inline float mix(float a, float b, float p) { return a + (b - a) * p; }
static inline float hash(uint32_t i) {
  i ^= i >> 16;
  i *= 0x7feb352d;
  i ^= i >> 15;
  i *= 0x846ca68b;
  i ^= i >> 16;
  return float(i >> 8) * (2.0f / 16777216.0f) - 1.f;
}
static inline B out8(float f) { return B(min(255.f, max(0.f, f + .5f))); }
static inline float linear(const B *src, int w, int h, float a, float b,
                           int ch) {
  float x = max(0.f, min(w - 1.001f, a)), y = max(0.f, min(h - 1.001f, b));
  int m = int(x), n = int(y);
  float s = x - m, t = y - n;
  const B *pt = src + 4 * (n * w + m) + ch;
  return mix(mix(pt[0], pt[4], s), mix(pt[w * 4], pt[w * 4 + 4], s), t);
}
static inline void lut3(const float *lut, float r, float g, float b,
                        float *rout) {
  const int dr = 3, dg = 3 * 33, db = 3 * 33 * 33;
  float x = min(31.99999f, max(0.f, r * .125490196078431f)),
        y = min(31.99999f, max(0.f, g * .125490196078431f)),
        z = min(31.99999f, max(0.f, b * .125490196078431f));
  const float *t = lut + int(x) * dr + int(y) * dg + int(z) * db;
  float a = x - int(x), q = y - int(y), m = z - int(z);
  // Tetrahedral interpolation, preserve neutral-axis control points.
  int i = dr, j = dg, k = db;
  if (q > a) {
    swap(a, q);
    swap(i, j);
  }
  if (m > q) {
    swap(q, m);
    swap(j, k);
  }
  if (q > a) {
    swap(a, q);
    swap(i, j);
  }
  for (int c = 0; c < 3; c++)
    rout[c] = (1 - a) * t[c] + (a - q) * t[c + i] + (q - m) * t[c + i + j] +
              m * t[c + i + j + k];
}
extern "C" void printfilm(const B *src, B *dst, const B *near, const B *wide,
                          const B *cloud, const float *lut, int w, int h, int n,
                          float cx, float cy, float t, float dye,
                          float aberration, float grain, float halo,
                          float paper, float caustic, float iris, float diffusion, float defocus, float burst, float finish, int shot) {
  float k = w / 1920.f, inv = 1.f / k;
  float px = 1.f / w, py = 1.f / h;
  const float yy[3] = {.2126f, .7152f, .0722f};
  uint32_t ft = uint32_t(n * 2383 + 11) * 197831u;
  for (int y = 0; y < h; y++) {
    float yn = (y + .5f) * py, dy = (yn - .5f) * 2;
    float phase = sin((y * inv + t * 1.2f) * 1.570796f);
    float swp = .48f + sin((yn + t * .12f) * 3.14159265f) * .24f;
    for (int x = 0; x < w; x++) {
      int off = 4 * (y * w + x);
      float xn = (x + .5f) * px, dx = (xn - .5f) * 2;
      const B *p = src + off;
      float Y = p[0] * .0722f + p[1] * .7152f + p[2] * .2126f;
      float fx = (x * inv - cx) / 980.f, fy = (y * inv - cy) / 980.f;
      float rad = fx * fx + fy * fy;
      float edge = smooth(.52f * (dx * dx + dy * dy) - .052f);
      float un = smooth((Y - 12) / 150.f) * smooth((250 - Y) / 86.f);
      float luma = Y / 255.f;
      // Pull opposite spectra away from the optical anchor only in outer zones.
      float sep = k * aberration * (.095f + 1.45f * min(1.75f, rad)) *
                  (1.f + .82f * caustic);
      float protected_white =
          smooth((Y - 133.f) / 87.f) *
          smooth((33.f - abs(float(p[2]) - float(p[0]))) / 30.f);
      sep *= 1.f - .88f * protected_white;
      // Attenuate the lens at the reading plane. An ink counter is not a saturated fringe.
      float txt=0.f;
      if (shot==3 || shot==10)txt=smooth((xn-.395f)*8.f);
      if (shot==2 || shot==11)txt=smooth((.565f-xn)*8.f);
      if (shot==4)txt=smooth((abs(dx)-.50f)*7.f);
      if (shot==5)txt=smooth((abs(dy)-.32f)*9.f);
      if (shot==6)txt=smooth((abs(dx)-.18f)*5.f);
      if (shot==7||shot==8)txt=smooth((.51f-xn)*8.f);
      if (shot==9)txt=smooth((yn-.35f)*12.f);
      if (shot==12)txt=smooth((xn-.49f)*10.f);
      if(shot==1)txt=smooth((abs(dx)-.43f)*12.f);
      txt*=1.f-.31f*burst;
      sep = min(sep, (3.75f+2.7f*burst)*k);
      sep *= 1.f-.7f*txt;
      float nx = sep * fx, ny = sep * fy;
      float r = mix(p[2], linear(src, w, h, x + nx, y + ny, 2), .64f);
      float b = mix(p[0], linear(src, w, h, x - nx, y - ny, 0), .65f);
      float g = p[1];
      // The centre remains in sharp focus. Separate peripheral lens defocus from the Gaussian.
      float field = smooth((.61f*rad+.51f*edge-.32f)*1.34f);
      float coc = k*(1.55f+6.31f*burst)*field*defocus*(1.f-.71f*txt);
      float rgb[3] = {r, g, b}, z[3];
      if(coc>.39f){
         for(int ch=0;ch<3;ch++){
           int a=2-ch;
           float sx=x+(1-ch)*nx*.53f, sy=y+(1-ch)*ny*.53f;
           float blur=0;
           for (int j=0;j<6;j++){
              const float cs[]={1,.5f,-.5f,-1,-.5f,.5f}, si[]={0,.8660254f,.8660254f,0,-.8660254f,-.8660254f};
              blur+=linear(src,w,h,sx+coc*cs[j],sy+coc*si[j],a);
           }
           rgb[ch]=mix(rgb[ch],blur/6,.63f*smooth((coc-.39f)*1.45f));
         }
      }
      float tint = 1 - .56f * paper;
      float nearY =
          near[off + 2] * .2126f + near[off + 1] * .7152f + near[off] * .0722f;
      float highclamp = .28f + .72f * un;
      float detail = max(-9.f, min(10.f, (Y - nearY) * .27f)) * highclamp;
      float nm = (Y - wide[off + 3]) * 0.072f;
      float scatter =
          sat((wide[off + 3] - 114.f) / 113.f) * smooth((Y - 28.f) / 156.f);
      float veil =
          smooth((Y - 16.f) / 76.f) * (1.f - smooth((Y - 146.f) / 104.f));
      float airmass = 1.f - edge * (.143f * tint + .037f * paper) *
                                (.18f + .82f * smooth((223 - Y) / 58.f));
      // Cross-process the low/mid/bright values independently.
      lut3(lut, r, g, b, z);
      uint32_t pos = (y * w + x);
      float grit = hash(pos + ft) +
                   .75f * hash((y >> 1) * w + (x >> 1) + ft * 49543u) +
                   .44f * hash((y >> 2) * w + (x >> 2) + ft * 7829u);
      float texture = hash(pos ^ 0xc74aaf13u) +
                      .75f * hash(((y / 2) * w + x / 2) ^ 0x49cd5155u);
      // Fixed, low-frequency emulsion survives web transcode. The finer field changes at every exposure.
      float stamp = hash((y/3)*w+(x/3)+0x31f9a714u);
      float clump = hash((y/2)*w+(x/2)+uint32_t(n/3)*278067u);
      float density = (.28f + .79f * (1.f - abs(luma - .48f) * 1.91f));
      float noise = grain * (density * (grit * .72f + texture * .66f) +
                             (.40f * paper + .13f) * texture);
      noise+=grain*((.27f*stamp+.20f*clump)*(.59f+.42f*density));
      noise*=1.f-.21f*protected_white;
      float screen = iris * (.24f + .76f * un) *
                     (1.18f * phase + .98f * hash(y * 641u + 3311u));
      float hal[3] = {.83f, .99f, 1.30f};
      if (shot == 12 || shot == 10) {
        hal[0] = 1.16f;
        hal[1] = .92f;
        hal[2] = 1.05f;
      }
      if (shot == 4 || shot == 8) {
        hal[0] = .72f;
        hal[1] = 1.12f;
        hal[2] = 1.18f;
      }
      for (int ch = 0; ch < 3; ch++) {
        int j = 2 - ch;
        float val = mix(rgb[ch], z[ch], dye);
        float far = cloud[off + j] * .58f + wide[off + j] * .47f;
        float spl = halo * (.84f + .32f * caustic) * (1 - .24f * paper) *
                    (.86f + .14f * swp);
        // Halation is a highlight-selected screen, not an exposure increase
        // over black.
        float glow = (far * .83f + 1.8f * scatter) * hal[ch] * spl *
                     (.58f + .42f * veil);
        float rim = max(0.f, float(near[off+j])-rgb[ch]);
        val += min(29.f, glow)*(1-val/255.f);
        // Warm return at the clear edge and a cooler, longer diffusion.
        const float coat[3]={.55f,.24f,.17f};
        float select=(.27f+.73f*smooth((nearY-48)/135.f));
        float plume=diffusion*select*(1.f-.53f*txt)*rim*coat[ch];
        val+=min(19.f,plume)*(1.f-smooth((val-125.f)/121.f));
        val+= (near[off+j]-rgb[ch])*diffusion*(.07f+.28f*edge)*(1.f-.75f*txt);
        float unsharp = detail * (.98f - .28f * paper) +
                        max(-7.f, min(8.f, nm)) * (.35f + .65f * un);
        val += unsharp*(1-.66f*diffusion*field) + (near[off + j] - rgb[ch]) * .056f;
        val = val * airmass;
        if (val > 226.f) {
          float vmax = ch == 2 ? 249.6f : 250.9f;
          float u = val - 226.f;
          val = 226.f +
                u / (1.f + u * max(0.f, 1.f / (vmax - 226.f) - 1.f / 31.f));
        }
        val += noise + screen;
        dst[off + j] = out8(val);
      }
      if (finish > 0.f) {
        const float chroma = float(max(p[0], max(p[1], p[2]))) - float(min(p[0], min(p[1], p[2])));
        const float stock = smooth((Y - 1.5f + .19f * chroma) * .07143f) *
                            smooth((254.5f - Y + .13f * chroma) * .05556f);
        if (stock > .001f) {
          // Separate the engraved edge, the ink surround and the transmitted light.
          const float cut = Y - nearY;
          const float bank = nearY - wide[off + 3];
          const float reach = float(cloud[off + 3]) - wide[off + 3];
          const float stroke = max(abs(cut), .48f * max(abs(float(p[0]) - near[off]),
                                                         abs(float(p[2]) - near[off + 2])));
          const float clear = smooth((39.f - stroke) * .0303f);
          const float blank = smooth((13.f - stroke - .27f * abs(bank)) * .094f);
          const float blue = smooth((float(p[0]) - p[2] - 3.f) * .027f);
          const float skin = smooth((float(p[2]) - p[1] - 1.f) * .125f) *
                             smooth((Y - 34.f) * .025f);
          const bool portrait = shot <= 1 || shot == 5 || shot == 6 || shot == 9 || shot == 12;
          const bool lake = shot == 4 || shot == 7 || shot == 8;
          const float sheet = sat(max(paper, (shot == 2 || shot == 10) ? .92f : 0.f));
          const float water = blue * sat((lake ? .92f : .29f) + .36f * caustic);
          float drawing = portrait ? 1.f : 0.f;
          if (shot == 5) drawing = smooth((.52f - abs(dy)) * 6.f);
          if (shot == 6) drawing = smooth((.32f - dx * dx - .43f * dy * dy) * 5.f);
          if (shot == 9) drawing = smooth((.63f - yn) * 5.f);
          if (shot == 12) drawing = smooth((.59f - xn) * 6.f);
          const float reserve = max(skin, drawing * (1.f - .60f * blue));
          const float space = blank * (1.f - .43f * txt) * (1.f - reserve);

          // Fixed, rotated emulsion fields. Each scale bends the next, not the artwork.
          auto bath = [](float u, float v, uint32_t seed) {
            u += 4096.f;
            v += 4096.f;
            const int i = int(u), j = int(v);
            const float a = smooth(u - i), b = smooth(v - j);
            const uint32_t q = uint32_t(i) * 0x9e3779b1u + uint32_t(j) * 0x85ebca77u + seed;
            return mix(mix(hash(q), hash(q + 0x9e3779b1u), a),
                       mix(hash(q + 0x85ebca77u), hash(q + 0x24234428u), a), b);
          };
          const float scale = min(inv, 1.16f);
          const float X = (x + .5f) * scale, V = (y + .5f) * scale;
          const float pool = bath(.0161f * X + .0097f * V, .0113f * V - .0052f * X, 0xa5713dc9u);
          const float floc = bath(.067f * X - .043f * V + .84f * pool,
                                  .083f * V + .039f * X - .61f * pool, 0x3648bf21u);
          const float silver = bath(.294f * X + .117f * V + .51f * floc,
                                    .307f * V - .106f * X + .79f * pool, 0xc15897adu);

          // Broken transverse fibres and sparse pigment pits, confined to open stock.
          float tooth = 0.f;
          if (space > .035f && !portrait && skin < .05f) {
            const float thread = bath(.047f * X + .014f * V + .63f * pool,
                                      .416f * V - .023f * X + 1.17f * pool + .21f * floc,
                                      0x7d3b426fu);
            const float pit = smooth((-silver - .48f) * 2.65f);
            tooth = space * ((1.65f + 6.8f * thread * thread) * thread *
                             (.78f + .36f * sheet) - (2.3f + 2.1f * sheet) * pit);
          }

          const float printY = .0722f * dst[off] + .7152f * dst[off + 1] + .2126f * dst[off + 2];
          const float deep = smooth((139.f - printY) * .0091f);
          const float cream = smooth((printY - 147.f) * .0115f);
          const float light = min(2.6f, max(-1.35f, reach * .046f));
          const float relief = min(2.4f, max(-2.4f, .117f * cut + .044f * bank));
          const float body = (3.25f + 1.15f * water) * pool + (4.85f + .56f * sheet) * floc;
          const float beads = (4.55f + .68f * sheet) * silver + .92f * texture;
          float tone = (.56f + .44f * blank) * (body + beads) + tooth;
          tone += relief + light * (.47f + .31f * water) - .62f * deep;
          tone -= cream * (.48f + .24f * max(0.f, tone));

          // A narrow refracted fold inside the blue wash, fed by surrounding light.
          const float fold = smooth((.181f - abs(pool - .34f * floc - .065f)) * 5.52f);
          const float facet = water * (.35f + .65f * blank) * fold *
                              smooth((floc + .16f) * 1.85f) * (6.1f + 1.62f * light);
          const float ink = (1.f - cream) * (1.12f + 2.42f * deep + 1.18f * blue) *
                            (1.f - .47f * reserve);
          const float core = smooth((-cut - 1.2f) * .092f) * (1.f - .72f * txt) *
                             (1.65f + .85f * blue);
          const float warm = cream * (2.85f + .89f * sheet) * (1.f - .48f * reserve);
          const float delta[3] = {
            tone + ink - warm + 1.13f * facet + .50f * light - .32f * core,
            tone + .14f * ink + .09f * warm + .84f * facet,
            tone - .49f * ink + .45f * warm + .24f * facet + core
          };
          const float amount = finish * stock * (.17f + .83f * clear) *
                               (1.f - txt * (.17f + .32f * (1.f - blank))) *
                               (1.f - .33f * reserve);
          for (int c = 0; c < 3; ++c) {
            const float v = dst[off + c];
            const float d = max(-min(18.f, .72f * v),
                                min(min(18.f, .72f * (255.f - v)), amount * delta[c]));
            dst[off + c] = out8(v + d);
          }
        }
      }
      dst[off + 3] = 255;
    }
  }
}
