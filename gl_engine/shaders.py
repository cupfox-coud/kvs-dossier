"""Clean-room GLSL #version 430 shaders for KVS v2.0 Optical Printer."""

from __future__ import annotations

_NOISE_GLSL = r"""
float kvsHash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}
float kvsVNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = kvsHash(i);
    float b = kvsHash(i + vec2(1.0, 0.0));
    float c = kvsHash(i + vec2(0.0, 1.0));
    float d = kvsHash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float kvsFbm(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < 4; ++i) {
        v += a * kvsVNoise(p);
        p = rot * p * 2.07 + vec2(7.3, 13.1);
        a *= 0.5;
    }
    return v;
}
"""

MAIN_VS = r"""#version 430
in vec2 q;
in vec4 a0, a1, a2, a3, a4, a5, a6, a7;
layout(std430, binding = 1) buffer Matrices { mat4 M[]; };
uniform vec2 jit;
uniform vec2 ref_half;
uniform float focal;
out vec2 local_p;
flat out vec4 A0, A1, P, C1, C2, FI, Q, X;
out float view_z;
void main() {
    float pad = 2.0 + a1.w + a7.y;
    vec2 extent = a0.zw + pad;
    vec2 p = q * extent;
    local_p = p;
    float cs = cos(a1.x);
    float sn = sin(a1.x);
    vec2 world2 = a0.xy + vec2(cs * p.x - sn * p.y, sn * p.x + cs * p.y);
    vec4 v = M[int(a1.z + 0.5)] * vec4(world2, a7.x, 1.0);
    float w_clip = max(1e-3, (focal - v.z) / focal);
    view_z = v.z;
    gl_Position = vec4(
        v.x / ref_half.x + jit.x * w_clip,
        -v.y / ref_half.y + jit.y * w_clip,
        0.0,
        w_clip
    );
    A0 = a0; A1 = a1; P = a2; C1 = a3; C2 = a4; FI = a5; Q = a6; X = a7;
}
"""

MAIN_FS = (
    r"""#version 430
in vec2 local_p;
flat in vec4 A0, A1, P, C1, C2, FI, Q, X;
in float view_z;
out vec4 frag_col;
layout(std430, binding = 2) buffer PolyPts { vec4 V[]; };
layout(std430, binding = 3) buffer ClipShapes { vec4 K[]; };
uniform sampler2DArray atlas;
uniform sampler2D L0, L1, L2, CH, CZ, MEDIA;
uniform vec2 res;
uniform vec2 ref_half;
const float PI = 3.14159265359;
"""
    + _NOISE_GLSL
    + r"""
float sdRoundBox(vec2 p, vec2 b, float r) {
    vec2 d = abs(p) - b + r;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

float sdPolygon(vec2 p, int offset, int count) {
    float best = 1e12;
    float sgn = 1.0;
    for (int i = 0, j = count - 1; i < count; j = i, ++i) {
        vec2 a = V[offset + i].xy;
        vec2 b = V[offset + j].xy;
        vec2 e = b - a;
        vec2 w = p - a;
        float denom = max(dot(e, e), 1e-8);
        vec2 d = w - e * clamp(dot(w, e) / denom, 0.0, 1.0);
        best = min(best, dot(d, d));
        bvec3 c = bvec3(p.y >= a.y, p.y < b.y, e.x * w.y > e.y * w.x);
        if (all(c) || all(not(c))) sgn = -sgn;
    }
    return sgn * sqrt(best);
}

float wrapAngle(float a) {
    return mod(a + PI, 2.0 * PI) - PI;
}

float toneField(vec2 g) {
    if (FI.w < 0.5) {
        vec2 d = Q.zw - Q.xy;
        return clamp(dot(g - Q.xy, d) / max(dot(d, d), 1e-6), 0.0, 1.0);
    }
    if (FI.w < 1.5) {
        return clamp((length(g - Q.xy) - Q.z) / max(Q.w - Q.z, 1e-6), 0.0, 1.0);
    }
    vec2 s = (g - Q.xy) / max(Q.z, 1e-4);
    float r2 = dot(s, s);
    vec3 n = vec3(s, sqrt(max(0.0, 1.0 - r2)));
    float diff = max(0.0, dot(n, normalize(vec3(-0.52, -0.60, 0.61))));
    float rim = smoothstep(0.76, 1.0, r2) * 0.36 * max(0.0, dot(s, vec2(0.70, 0.62)));
    return clamp(1.0 - pow(diff, 0.82) * 1.06 - rim + 0.04, 0.02, 0.98);
}

float hatchMask(vec2 p, float pitch, float duty, float px) {
    float f = abs(fract(p.y / pitch) - 0.5) * pitch;
    return clamp((duty * 0.5 * pitch - f) / px + 0.5, 0.0, 1.0);
}

vec3 sampleGlassLayer(int lid, vec2 uv0) {
    vec2 uvc = clamp(uv0, vec2(0.001), vec2(0.999));
    vec4 s = (lid == 0) ? texture(L0, uvc) : (lid == 1) ? texture(L1, uvc) : (lid == 2) ? texture(L2, uvc) : texture(CH, uvc);
    return (s.a > 0.001) ? (s.rgb / s.a) : vec3(0.0);
}

float causticHeight(vec2 q, float t) {
    float z = 1.11 * sin(q.x * 1.86 + q.y * 0.47 + t) + 0.58 * sin(q.y * 3.39 - 0.38 * q.x - 1.18 * t);
    return z + 0.42 * sin(4.2 * q.x + 2.13 * q.y + 1.16 * t + 0.68 * z) + 0.233 * cos(3.19 * q.x - 4.94 * q.y - t - z);
}

void main() {
    int stype = int(A1.y + 0.5);
    vec2 p = local_p;
    float px = max(length(vec2(dFdx(p.x), dFdy(p.x))), length(vec2(dFdx(p.y), dFdy(p.y))));
    px = clamp(px, 1e-3, 80.0);

    // Optional depth test against the raymarched 3D centerpiece buffer (CZ)
    if (X.w > 0.5) {
        vec2 dz = texelFetch(CZ, ivec2(gl_FragCoord.xy), 0).xy;
        if (dz.x > 0.0 && dz.y > view_z) discard;
    }

    vec2 h = A0.zw;
    float d = 1e6;
    float cov = -1.0;
    float rad = length(p);
    float ang = atan(p.y, p.x);

    if (stype == 0) {
        d = sdRoundBox(p, h, P.x);
    } else if (stype == 1) {
        d = rad - h.x;
    } else if (stype == 2) {
        float da = abs(wrapAngle(ang - P.z));
        d = max(abs(rad - P.x) - P.y * 0.5, (da - P.w) * rad);
    } else if (stype == 3) {
        float n = max(1.0, P.z);
        float u = (ang - Q.y) / (2.0 * PI) * n;
        float k = floor(u + 0.5);
        float kk = mod(k, n);
        float isMaj = mod(kk, P.w) < 0.5 ? 1.0 : ((P.w > 3.0 && mod(kk, P.w * 0.5) < 0.5) ? 0.68 : Q.z);
        float tang = abs(u - k) / n * 2.0 * PI * rad;
        float rOuter = P.y;
        float rInner = mix(P.y, P.x, isMaj);
        float lo = min(rInner, rOuter);
        float hi = max(rInner, rOuter);
        float tw = Q.x * 0.5 * (isMaj > 0.9 ? 1.45 : 1.0);
        d = max(tang - tw, max(lo - rad, rad - hi));
        if (Q.w > 0.0) {
            float dw = abs(wrapAngle(ang - FI.y));
            d = max(d, (dw - Q.w) * rad);
        }
    } else if (stype == 4) {
        float u = (p.x + h.x) / max(P.x, 1e-4);
        float k = floor(u + 0.5);
        float isMaj = mod(k, P.y) < 0.5 ? 1.0 : ((P.y > 3.0 && mod(k, P.y * 0.5) < 0.5) ? 0.68 : P.w);
        float dx = abs(u - k) * P.x;
        float tw = P.z * 0.5 * (isMaj > 0.9 ? 1.45 : 1.0);
        d = max(dx - tw, max(-h.y - p.y, p.y + h.y - 2.0 * h.y * isMaj));
        d = max(d, abs(p.x) - h.x - 1.0);
    } else if (stype == 5) {
        d = sdPolygon(p, int(P.x + 0.5), int(P.y + 0.5));
    } else if (stype == 6) {
        if (any(greaterThan(abs(p), h))) discard;
        vec2 uv = mix(P.xy, P.zw, p / (2.0 * h) + 0.5);
        float v = texture(atlas, vec3(uv, X.z)).r;
        float fw = max(fwidth(v), 0.018);
        vec2 gGrad = max(abs(dFdx(uv)), abs(dFdy(uv))) * float(textureSize(atlas, 0).x);
        float minify = max(gGrad.x, gGrad.y);
        float sharp = clamp((v - 0.5) / fw + 0.5, 0.0, 1.0);
        // Preserve pre-filtered coverage when minifying so hairline serifs & CJK horizontal strokes never vanish
        cov = (A1.w > 0.0) ? v : mix(sharp, v, smoothstep(0.65, 1.45, minify));
    } else if (stype == 7) {
        float w = cos((ang - P.w) * P.y);
        float rEdge = P.x + P.z * clamp(w * 2.5, -1.0, 1.0);
        d = (rad - rEdge) * 0.78;
        if (Q.x > 0.0) d = max(d, Q.x - rad);
    } else if (stype == 8) {
        float seg = 2.0 * PI / max(3.0, P.y);
        float b = mod(ang - P.z + seg * 0.5, seg) - seg * 0.5;
        vec2 cp = rad * vec2(cos(b), sin(b));
        d = cp.x - P.x * cos(PI / max(3.0, P.y));
    } else if (stype == 9) {
        float ringD = abs(rad - h.x * 0.56) - P.x * 0.5;
        float crossV = max(abs(p.x) - P.x * 0.5, abs(p.y) - h.y);
        float crossH = max(abs(p.y) - P.x * 0.5, abs(p.x) - h.x);
        d = min(ringD, min(crossV, crossH));
    } else if (stype == 10) {
        float env = 1.0 - pow(clamp(abs(p.x) / max(h.x, 1e-4), 0.0, 1.0), 2.0);
        float wy = abs(p.y - P.x * sin(p.x * P.y + P.z) * env);
        d = max(wy - P.w * 0.5, abs(p.x) - h.x);
    } else if (stype == 11) {
        d = sdRoundBox(p, h, 0.0);
    }

    if (cov < 0.0) {
        if (X.y > 0.0) d = abs(d) - X.y * 0.5;
        if (P.w < -5.0 && stype != 11) d = -d;
        cov = (A1.w > 0.0) ? (1.0 - smoothstep(-A1.w, A1.w, d)) : clamp(0.5 - d / px, 0.0, 1.0);
    }

    int clipId = int(FI.x / 100.0);
    int fmode = int(mod(FI.x, 100.0) + 0.5);
    float cRot = cos(A1.x);
    float sRot = sin(A1.x);
    vec2 g = A0.xy + vec2(cRot * p.x - sRot * p.y, sRot * p.x + cRot * p.y);

    if (clipId > 0) {
        vec4 k0 = K[clipId * 2 - 2];
        vec4 k1 = K[clipId * 2 - 1];
        vec2 z = g - k0.yz;
        float cd;
        if (k0.x < 0.5) {
            cd = length(z) - k0.w;
        } else if (k0.x < 1.5) {
            float c2 = cos(k1.y);
            float s2 = sin(k1.y);
            vec2 rz = vec2(c2 * z.x + s2 * z.y, -s2 * z.x + c2 * z.y);
            cd = sdRoundBox(rz, vec2(k0.w, k1.x), 0.0);
        } else {
            cd = sdPolygon(g, int(k0.y + 0.5), int(k0.z + 0.5));
        }
        if (k1.w > 0.5) cd = -cd;
        cov *= clamp(0.5 - cd / px, 0.0, 1.0);
    }

    if (cov <= 0.0005) discard;

    vec4 col = C1;
    if (stype == 11 || fmode == 12 || fmode == 13 || fmode == 14 || fmode == 15 || fmode == 19) {
        vec2 uv = (stype == 11) ? mix(P.xy, P.zw, p / (2.0 * h) + 0.5) : (p / (2.0 * h) + 0.5);
        if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) discard;
        vec4 tex = texture(MEDIA, uv);
        if (tex.a <= 0.001) discard;
        vec3 straight = tex.rgb / max(tex.a, 1e-4);
        if (fmode == 13) {
            // Live 2-ink halftone screen preserving subject alpha
            float an = FI.z;
            vec2 u = mat2(cos(an), -sin(an), sin(an), cos(an)) * g / max(FI.y, 1.0);
            float lum = clamp(dot(straight, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
            float tone = clamp(pow(1.0 - lum, 0.9), 0.0, 1.0);
            vec2 cs = cos(u * 2.0 * PI);
            float pat = 0.5 + 0.25 * (cs.x + cs.y);
            float gr = max(0.02, length(vec2(dFdx(u.x), dFdy(u.x))) * PI * 0.5);
            float m = clamp((pat - (1.0 - tone)) / gr + 0.5, 0.0, 1.0);
            m = mix(m, tone, smoothstep(0.35, 0.85, px / max(FI.y, 1.0)));
            vec3 inkMix = mix(C2.rgb, C1.rgb, m);
            col = vec4(inkMix, C1.a * tex.a);
        } else if (fmode == 14) {
            // Live copperplate line engraving preserving subject alpha
            float an = FI.z;
            vec2 u = mat2(cos(an), -sin(an), sin(an), cos(an)) * g;
            float lum = clamp(dot(straight, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
            float tone = clamp(1.0 - lum, 0.0, 1.0);
            float m = mix(hatchMask(u, max(FI.y, 1.0), tone, px), tone, smoothstep(0.4, 0.9, px / max(FI.y, 1.0)));
            col = vec4(mix(C2.rgb, C1.rgb, m), C1.a * tex.a);
        } else if (fmode == 15) {
            // Solid/gradient silhouette matte using subject alpha
            col = vec4(C1.rgb, C1.a * tex.a);
        } else if (fmode == 19) {
            // Risograph / 3-stop editorial duotone harmonizer
            float ctr = (Q.x > 0.0) ? Q.x : 1.0;
            float expo = (Q.y > 0.0) ? Q.y : 1.0;
            float preserve = clamp(Q.z, 0.0, 1.0);
            float hiLift = (FI.y > 0.0) ? clamp(FI.y, 0.0, 1.0) : 0.86;
            vec3 graded = pow(max(straight, vec3(0.0)), vec3(ctr)) * expo;
            float lum = clamp(dot(graded, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
            vec3 hiInk = mix(C2.rgb, vec3(0.95, 0.93, 0.89), hiLift);
            vec3 duo = (lum < 0.5)
                ? mix(C1.rgb, C2.rgb, smoothstep(0.0, 0.52, lum))
                : mix(C2.rgb, hiInk, smoothstep(0.46, 1.0, lum));
            vec3 harmonized = mix(duo, graded * mix(vec3(1.0), clamp(C2.rgb * 1.15 + 0.22, 0.0, 1.25), 0.32), preserve);
            col = vec4(harmonized, C1.a * tex.a);
        } else {
            // Direct linear-light media with tint + contrast (Q.x) + exposure (Q.y)
            float ctr = (Q.x > 0.0) ? Q.x : 1.0;
            float expo = (Q.y > 0.0) ? Q.y : 1.0;
            vec3 graded = pow(max(straight, vec3(0.0)), vec3(ctr)) * expo;
            col = vec4(graded * C1.rgb, C1.a * tex.a);
        }
    } else if (fmode == 1) {
        // Organic paper fiber / tooth grain
        float n = kvsFbm(g * 0.012 + vec2(FI.y));
        float m = kvsVNoise(g * vec2(0.85, 0.17)) * 0.5 + kvsVNoise(g * vec2(0.18, 1.05) + 9.0) * 0.5;
        col.rgb *= 1.0 + FI.z * ((n - 0.5) * 0.17 + (m - 0.5) * 0.09);
    } else if (fmode == 2) {
        float tn = toneField(g);
        float an = FI.z;
        vec2 u = mat2(cos(an), -sin(an), sin(an), cos(an)) * g / max(FI.y, 1.0);
        vec2 cs = cos(u * 2.0 * PI);
        float pat = 0.5 + 0.25 * (cs.x + cs.y);
        float gr = max(0.02, length(vec2(dFdx(u.x), dFdy(u.x))) * PI * 0.5);
        float m = clamp((pat - (1.0 - tn)) / gr + 0.5, 0.0, 1.0);
        m = mix(m, tn, smoothstep(0.35, 0.85, px / max(FI.y, 1.0)));
        col = mix(C2, C1, m);
    } else if (fmode == 3) {
        float an = FI.z;
        vec2 u = mat2(cos(an), -sin(an), sin(an), cos(an)) * (g - Q.xy);
        float tn = toneField(g);
        if (FI.w > 1.5) {
            float rr = max(Q.z, 1.0);
            float b = 1.0 - clamp(dot(u, u) / (rr * rr), 0.0, 1.0);
            u.y += sqrt(b) * rr * 0.34;
        }
        col = mix(C2, C1, mix(hatchMask(u, max(FI.y, 1.0), tn, px), tn, smoothstep(0.4, 0.9, px / max(FI.y, 1.0))));
    } else if (fmode == 4) {
        vec2 z = abs(fract(g / max(FI.y, 1.0) + 0.5) - 0.5) * FI.y;
        col = mix(C2, C1, clamp((FI.z * 0.5 - min(z.x, z.y)) / px + 0.5, 0.0, 1.0));
    } else if (fmode == 5) {
        float rr = length(g - Q.xy);
        float aa = atan(g.y - Q.y, g.x - Q.x);
        float m = 0.0;
        for (int i = 0; i < 3; ++i) {
            float phase = float(i) * 2.0943951;
            float w = rr + FI.w * sin(aa * Q.z + phase + rr * Q.w);
            float z = abs(fract(w / max(FI.y, 1.0)) - 0.5) * FI.y;
            m = max(m, clamp((FI.z * 0.5 - z) / px + 0.5, 0.0, 1.0));
        }
        col = mix(C2, C1, m);
    } else if (fmode == 6 || fmode == 16) {
        vec2 uv = (fmode == 6) ? (gl_FragCoord.xy / res) : vec2(g.x / (2.0 * ref_half.x) + 0.5, 0.5 - g.y / (2.0 * ref_half.y));
        uv = (uv - 0.5 - vec2(Q.x / (2.0 * ref_half.x), -Q.y / (2.0 * ref_half.y))) / max(Q.z, 1e-3) + 0.5;
        vec2 sampleUv = uv;
        vec2 ctr = vec2(0.0);
        if (Q.w > 0.0) {
            float an = 0.6;
            mat2 rm = mat2(cos(an), -sin(an), sin(an), cos(an));
            vec2 u = rm * g / Q.w;
            ctr = transpose(rm) * (floor(u) + 0.5) * Q.w - g;
            sampleUv = uv + vec2(ctr.x / (2.0 * ref_half.x), -ctr.y / (2.0 * ref_half.y)) / max(Q.z, 1e-3);
        }
        int lid = int(FI.y + 0.5);
        vec4 src = (lid == 0) ? texture(L0, sampleUv) : (lid == 1) ? texture(L1, sampleUv) : (lid == 2) ? texture(L2, sampleUv) : texture(CH, sampleUv);
        if (Q.w > 0.0) {
            float lum = sqrt(clamp(dot(src.rgb, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0));
            float w = length(ctr) / Q.w;
            float m = clamp((sqrt(1.0 - lum) * 0.72 - w) * Q.w / px + 0.5, 0.0, 1.0);
            col = mix(C2, C1, m);
        } else {
            col = vec4((src.a > 0.0) ? src.rgb / max(src.a, 1e-4) : vec3(0.0), src.a) * C1;
        }
    } else if (fmode == 7) {
        float u = dot(g, vec2(cos(FI.z), sin(FI.z))) / max(FI.y, 1.0);
        float z = abs(fract(u) - 0.5);
        col = mix(C2, C1, clamp((FI.w * 0.5 - z) * FI.y / px + 0.5, 0.0, 1.0));
    } else if (fmode == 8) {
        float z = abs(fract(length(g - Q.xy) / max(FI.y, 1.0)) - 0.5) * FI.y;
        col = mix(C2, C1, clamp((FI.z * 0.5 - z) / px + 0.5, 0.0, 1.0));
    } else if (fmode == 9) {
        col = mix(C1, C2, toneField(g));
    } else if (fmode == 10) {
        float n = kvsFbm(g * vec2(0.02, 0.16)) * 0.6 + kvsFbm(g * 0.35) * 0.4;
        col.a *= mix(1.0, smoothstep(FI.y - 0.12, FI.y + 0.06, n), FI.z);
    } else if (fmode == 11) {
        vec2 z = g - Q.xy;
        float aa = atan(z.y, z.x) + FI.y;
        float rr = length(z);
        float b = 0.5 + 0.5 * sin(aa * 2.0 + 0.6 * sin(aa * 3.0));
        b = pow(b, 2.2) * 0.9 + 0.35 * pow(0.5 + 0.5 * sin(aa * 5.0 + 1.3), 8.0);
        b *= 0.93 + 0.14 * kvsHash(vec2(floor(rr * 1.4), 3.0));
        col.rgb = mix(C2.rgb, C1.rgb, clamp(b, 0.0, 1.0));
        col.a = C1.a;
    } else if (fmode == 17) {
        // Crystalline rime / fern-frost growth (inspired by cryogenic-v14/src/rime.cpp)
        float age = clamp(FI.y, 0.0, 1.0);
        float freq = (FI.z > 0.0) ? FI.z : 0.022;
        float glintAmt = (FI.w > 0.0) ? FI.w : 0.85;
        vec2 fp = g * freq;
        mat2 r1 = mat2(0.848, -0.530, 0.530, 0.848);   // ~32 deg
        mat2 r2 = mat2(0.530, 0.848, -0.848, 0.530);   // ~-58 deg
        float needleA = 1.0 - abs(kvsFbm(r1 * fp * vec2(1.0, 3.6)) * 2.0 - 1.0);
        float needleB = 1.0 - abs(kvsFbm(r2 * fp * vec2(1.3, 4.1) + vec2(11.3, 7.1)) * 2.0 - 1.0);
        float branch = max(pow(needleA, 2.2), pow(needleB, 2.4) * 0.9);
        float salt = kvsFbm(fp * 2.6 + vec2(3.7, 9.2)) * 0.72 + kvsHash(floor(g * 0.65)) * 0.28;
        float outer = clamp(length(p / max(h, vec2(1.0))), 0.0, 1.0);
        float phase = clamp(0.18 + 0.34 * (1.0 - outer) + 0.32 * (1.0 - salt) - 0.26 * branch, 0.0, 1.0);
        float grow = smoothstep(0.64 * phase, 0.64 * phase + 0.36, age);
        float cover = clamp(grow * (0.28 + 0.72 * smoothstep(0.28, 0.82, branch * 0.8 + salt * 0.45)), 0.0, 1.0);
        float spark = grow * smoothstep(0.68, 0.98, branch * 0.78 + salt * 0.48) * glintAmt;
        vec3 baseCol = mix(C1.rgb, C2.rgb, cover * 0.92);
        baseCol += vec3(0.84, 0.94, 1.08) * spark * 0.72;
        col = vec4(baseCol, C1.a);
    } else if (fmode == 18) {
        // Faceted ice crystal & Jacobian caustic shimmer (cryogenic-v14/src/ice.cpp + drypoint.frag)
        float ph = FI.y;
        float dens = (FI.z > 0.0) ? FI.z : 0.012;
        float disp = (FI.w > 0.0) ? FI.w : 0.32;
        vec2 cp = g * dens;
        // Angular Voronoi/triangular facet planes from quantized local lattice
        vec2 cell = floor(cp * 1.45);
        vec2 fuv = fract(cp * 1.45) - 0.5;
        float h1 = kvsHash(cell);
        float h2 = kvsHash(cell + vec2(17.3, 9.1));
        float triPlane = dot(fuv, normalize(vec2(h1 - 0.5, h2 - 0.5) + vec2(0.001, 0.0)));
        float facet = clamp(0.5 + 0.5 * sign(triPlane) * smoothstep(0.02, 0.38, abs(triPlane)), 0.0, 1.0);
        float ridge = 1.0 - smoothstep(0.0, 0.09, abs(triPlane));
        // Finite-difference Jacobian caustic gain
        vec2 qC = cp * 1.9;
        vec2 eps = vec2(0.04, 0.0);
        float z0 = causticHeight(qC, ph);
        float zx = causticHeight(qC + eps, ph);
        float zy = causticHeight(qC + eps.yx, ph);
        float zxx = (zx + causticHeight(qC - eps, ph) - 2.0 * z0) * 52.0;
        float zyy = (zy + causticHeight(qC - eps.yx, ph) - 2.0 * z0) * 52.0;
        float zxy = (causticHeight(qC + eps + eps.yx, ph) - zx - zy + z0) * 52.0;
        float det = abs((1.0 + zxx) * (1.0 + zyy) - zxy * zxy);
        float caustic = clamp(0.32 / max(0.18, det) - 0.14, 0.0, 1.0);
        // Chromatic studio reflection + prism dispersion
        vec3 baseRef = mix(C1.rgb, C2.rgb, clamp(facet * 0.52 + caustic * 0.68, 0.0, 1.0));
        vec3 prism = vec3(
            smoothstep(0.15, 0.95, ridge * 0.75 + caustic * 0.8 + sin(ph + h1 * 6.283) * 0.18),
            smoothstep(0.25, 0.95, ridge * 0.65 + caustic * 0.75),
            smoothstep(0.10, 0.92, ridge * 0.85 + caustic * 0.9 - sin(ph + h2 * 6.283) * 0.16)
        );
        vec3 finalIce = baseRef + (prism - vec3(0.35)) * disp * 0.55 + vec3(0.76, 0.90, 1.06) * (ridge * 0.42 + smoothstep(0.55, 1.0, caustic) * 0.48);
        col = vec4(max(finalIce, vec3(0.0)), C1.a);
    } else if (fmode == 20) {
        // Offscreen L0..L2/CH optical refractive glass / frosted crystal lens
        int lid = int(FI.y + 0.5);
        float refrPx = (abs(FI.z) > 0.001) ? FI.z : 18.0;
        float disp = clamp(FI.w, 0.0, 1.5);
        float frost = clamp(Q.x, 0.0, 1.0);
        float rimPow = (Q.y >= 0.0) ? Q.y : 0.75;
        vec2 n2 = p / max(h, vec2(1.0));
        float nLen = length(n2);
        vec2 micro = vec2(kvsFbm(g * 0.018) - 0.5, kvsFbm(g * 0.018 + vec2(13.7, 5.9)) - 0.5) * 0.34;
        vec2 bend = (n2 * (0.45 + 0.85 * nLen * nLen) + micro) * (refrPx / max(res, vec2(1.0)));
        // Flip Y sign because screen gl_FragCoord.y runs bottom-to-top while local p.y runs top-to-bottom
        vec2 dispUv = vec2(bend.x, -bend.y);
        vec2 suv = gl_FragCoord.xy / max(res, vec2(1.0));
        vec3 rS, gS, bS;
        if (frost > 0.01) {
            float radPx = frost * 10.0;
            vec2 stepUv = vec2(radPx) / max(res, vec2(1.0));
            rS = vec3(0.0); gS = vec3(0.0); bS = vec3(0.0);
            vec2 offsets[5] = vec2[5](vec2(0.0), vec2(1.0, 0.0), vec2(-1.0, 0.0), vec2(0.0, 1.0), vec2(0.0, -1.0));
            for (int ti = 0; ti < 5; ++ti) {
                vec2 o = offsets[ti] * stepUv;
                rS += sampleGlassLayer(lid, suv + dispUv * (1.0 + disp * 0.35) + o);
                gS += sampleGlassLayer(lid, suv + dispUv + o);
                bS += sampleGlassLayer(lid, suv + dispUv * (1.0 - disp * 0.35) + o);
            }
            rS *= 0.2; gS *= 0.2; bS *= 0.2;
        } else {
            rS = sampleGlassLayer(lid, suv + dispUv * (1.0 + disp * 0.35));
            gS = sampleGlassLayer(lid, suv + dispUv);
            bS = sampleGlassLayer(lid, suv + dispUv * (1.0 - disp * 0.35));
        }
        vec3 refr = vec3(rS.r, gS.g, bS.b);
        float edgeBevel = max(smoothstep(0.76, 0.99, nLen), 1.0 - smoothstep(0.0, max(px * 4.5, 4.0), abs(d)));
        float fres = pow(clamp(nLen, 0.0, 1.0), 3.0) * 0.45 + edgeBevel * 0.85;
        vec3 glassBody = mix(refr, refr * C1.rgb + C1.rgb * 0.22, clamp(C1.a, 0.0, 1.0) * 0.55);
        vec3 glassCol = glassBody + C2.rgb * fres * rimPow;
        col = vec4(max(glassCol, vec3(0.0)), 1.0);
    }

    float outA = clamp(col.a, 0.0, 1.0) * cov;
    frag_col = vec4(col.rgb * outA, outA);
}
"""
)

QUAD_VS = r"""#version 430
in vec2 q;
out vec2 uv;
void main() {
    uv = q * 0.5 + 0.5;
    gl_Position = vec4(q, 0.0, 1.0);
}
"""

CHROME_FS = (
    r"""#version 430
in vec2 uv;
layout(location = 0) out vec4 out_col;
layout(location = 1) out vec4 out_depth;
uniform vec2 jit;
uniform vec2 ref_half;
uniform float focal;
uniform mat4 inv_xf;
uniform mat4 fw_xf;
uniform float core_r, core_glow, blade_len, blade_open, light_gain, spin, floor_light, bound_r;
uniform int num_rings, num_blades;
uniform vec4 rg[6];
uniform vec4 rx[6];
uniform mat3 rm[6];
uniform vec3 tint[6];
uniform vec3 accent_light;
uniform vec3 core_tint;
uniform vec3 floor_tint;
"""
    + _NOISE_GLSL
    + r"""
const float PI = 3.14159265359;
int g_mat = 0;

float sdRingBand(vec3 p, vec4 g, vec4 x) {
    float r = length(p.xy);
    vec2 q = vec2(r - g.x, p.z);
    float a = atan(p.y, p.x);
    float w = g.y;
    float h = g.z;
    vec2 b = abs(q) - vec2(w, h) * 0.5 + x.z;
    float d = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - x.z;
    if (x.y > 0.0) {
        float n = x.y;
        float s = (fract(a / (2.0 * PI) * n + 0.5) - 0.5) / n * 2.0 * PI * r;
        float slot = max(abs(s) - x.w, -(q.x - w * 0.5 + w * 0.34));
        d = max(d, -slot);
    }
    float groove = max(abs(abs(q.x) - w * 0.22) - 1.6, h * 0.5 - 2.5 - abs(q.y));
    d = max(d, -groove);
    if (x.x > 0.0) {
        float gap = abs(mod(a + PI, 2.0 * PI) - PI);
        d = max(d, (x.x - gap) * min(r, g.x));
    }
    return d;
}

float sceneSdf(vec3 p) {
    float d = 1e6;
    g_mat = 0;
    float lenP = length(p);
    if (core_r > 0.5) {
        d = lenP - core_r;
        g_mat = 9;
    }
    for (int i = 0; i < num_rings; ++i) {
        float approx = abs(lenP - rg[i].x) - rg[i].y - rg[i].z - 20.0;
        if (approx > 42.0) {
            d = min(d, approx);
            continue;
        }
        float e = sdRingBand(rm[i] * p, rg[i], rx[i]);
        if (e < d) {
            d = e;
            g_mat = i + 1;
        }
    }
    if (num_blades > 0) {
        float seg = 2.0 * PI / float(num_blades);
        float a = atan(p.y, p.x) + spin;
        float k = floor(a / seg + 0.5);
        a -= k * seg;
        float r = length(p.xy);
        vec3 q = vec3(r * cos(a), r * sin(a), p.z);
        q.x -= blade_len * (0.62 + blade_open * 0.5);
        float an = 0.55 + blade_open * 0.75;
        q.yz = mat2(cos(an), -sin(an), sin(an), cos(an)) * q.yz;
        float b2 = 0.28 + 0.35 * blade_open;
        q.xz = mat2(cos(b2), -sin(b2), sin(b2), cos(b2)) * q.xz;
        q.z += q.x * q.x * 0.0022;
        float hw = blade_len * 0.2 * (1.0 - 0.55 * smoothstep(-0.2, 0.45, q.x / max(blade_len, 1.0)));
        vec3 b = abs(q) - vec3(blade_len * 0.40, hw, 2.2);
        float e = (length(max(b, 0.0)) + min(max(b.x, max(b.y, b.z)), 0.0) - 1.6) * 0.72;
        if (e < d) {
            d = e;
            g_mat = 8;
        }
    }
    return d;
}

vec3 studioEnv(vec3 d) {
    float y = -d.y;
    vec3 c = mix(vec3(0.018, 0.020, 0.026), vec3(0.20, 0.215, 0.245), smoothstep(-0.9, 0.9, y));
    c = mix(c, vec3(0.006, 0.007, 0.010), smoothstep(0.0, 0.02, -y + 0.02) * smoothstep(-0.5, -0.02, y) * 0.92);
    float a = atan(d.x, d.z);
    c += vec3(1.9, 1.96, 2.08) * light_gain * smoothstep(0.42, 0.5, y) * smoothstep(0.96, 0.88, y) * smoothstep(1.02, 0.95, abs(a + 0.75));
    c += vec3(2.6, 2.68, 2.82) * light_gain * smoothstep(0.09, 0.075, abs(a - 1.15)) * smoothstep(-0.35, -0.28, y) * smoothstep(0.9, 0.8, y);
    c += vec3(1.3, 1.35, 1.44) * light_gain * smoothstep(0.045, 0.035, abs(a - 1.4)) * smoothstep(-0.5, -0.42, y) * smoothstep(0.8, 0.7, y);
    c += vec3(0.85, 0.88, 0.94) * light_gain * smoothstep(0.5, 0.44, abs(a - 2.8)) * smoothstep(-0.2, -0.12, y) * smoothstep(0.34, 0.3, y);
    c += accent_light * 1.35 * light_gain * smoothstep(0.33, 0.25, abs(a + 2.1)) * smoothstep(-0.62, -0.5, y) * smoothstep(0.12, 0.0, y);
    c += vec3(0.50, 0.52, 0.56) * light_gain * smoothstep(-0.62, -0.82, y);
    c += floor_light * floor_tint * smoothstep(0.05, -0.5, y);
    return c;
}

vec3 calcNormal(vec3 p, float e) {
    vec2 k = vec2(1.0, -1.0);
    return normalize(
        k.xyy * sceneSdf(p + k.xyy * e) +
        k.yyx * sceneSdf(p + k.yyx * e) +
        k.yxy * sceneSdf(p + k.yxy * e) +
        k.xxx * sceneSdf(p + k.xxx * e)
    );
}

float rayMarch(vec3 ro, vec3 rd, float t0, float tMax, int steps) {
    float t = t0;
    for (int i = 0; i < steps; ++i) {
        float d = sceneSdf(ro + rd * t);
        if (abs(d) < 0.04 + t * 0.00006) return t;
        t += d * 0.92;
        if (t > tMax) break;
    }
    return -1.0;
}

void main() {
    vec2 sp = vec2(
        (uv.x - 0.5) * 2.0 * ref_half.x - jit.x * ref_half.x,
        (0.5 - uv.y) * 2.0 * ref_half.y + jit.y * ref_half.y
    );
    vec3 eye = (inv_xf * vec4(0.0, 0.0, focal, 1.0)).xyz;
    vec3 tgt = (inv_xf * vec4(sp, 0.0, 1.0)).xyz;
    vec3 rd = normalize(tgt - eye);

    out_col = vec4(0.0);
    out_depth = vec4(0.0);

    float nearD = length(eye - rd * dot(eye, rd));
    float hz = core_glow * (exp(-nearD * nearD / (core_r * core_r * 3.2 + 1.0)) * 0.30 + 0.028 * exp(-nearD / (core_r * 3.0 + 1.0)));
    vec3 haze = core_tint * hz;

    float b = dot(eye, rd);
    float c = dot(eye, eye) - bound_r * bound_r;
    float disc = b * b - c;
    if (disc < 0.0) {
        out_col = vec4(haze, 0.0);
        return;
    }
    float root = sqrt(disc);
    float tHit = rayMarch(eye, rd, max(0.0, -b - root), -b + root, 128);
    if (tHit < 0.0) {
        out_col = vec4(haze, 0.0);
        return;
    }

    vec3 p = eye + rd * tHit;
    sceneSdf(p);
    int m = g_mat;
    float vz = (fw_xf * vec4(p, 1.0)).z;
    out_depth = vec4(1.0, vz, 0.0, 1.0);

    if (m == 9) {
        float facing = max(0.0, -dot(rd, normalize(p)));
        vec3 coreCol = core_tint * (1.05 + core_glow * 1.25 * pow(facing, 0.8));
        out_col = vec4(coreCol, 1.0);
        return;
    }

    vec3 n = calcNormal(p, 0.35);
    if (m < 8) {
        vec3 q = rm[m - 1] * p;
        float brush = (kvsHash(vec2(floor(length(q.xy) * 2.1), float(m))) - 0.5) * 0.05;
        n = normalize(n + brush * normalize(p + vec3(1e-4)));
    }
    vec3 refl = reflect(rd, n);
    vec3 f0 = (m < 8) ? tint[m - 1] : vec3(0.80, 0.82, 0.86);
    float fres = pow(1.0 - max(0.0, -dot(n, rd)), 5.0);
    vec3 F = mix(f0, vec3(1.0), fres * 0.85);

    float t2 = rayMarch(p + n * 0.8, refl, 1.0, 900.0, 52);
    vec3 envCol;
    if (t2 > 0.0) {
        vec3 p2 = p + n * 0.8 + refl * t2;
        sceneSdf(p2);
        int m2 = g_mat;
        if (m2 == 9) {
            envCol = core_tint * (1.28 + core_glow * 1.05);
        } else {
            vec3 n2 = calcNormal(p2, 0.6);
            vec3 r2 = reflect(refl, n2);
            vec3 tBase = (m2 < 8) ? tint[m2 - 1] : vec3(0.8);
            envCol = studioEnv(r2) * tBase * 0.86;
            vec3 l2 = normalize(-p2 + vec3(1e-4));
            envCol += core_tint * core_glow * 0.35 * pow(max(0.0, dot(r2, l2)), 12.0);
        }
    } else {
        envCol = studioEnv(refl);
    }

    vec3 toCore = -normalize(p + vec3(1e-4));
    float att = core_glow * clamp((core_r * core_r * 14.0) / max(dot(p, p), 1.0), 0.0, 1.5);
    float ao = clamp(sceneSdf(p + n * 9.0) / 9.0, 0.0, 1.0) * 0.55 + 0.45;
    vec3 col = envCol * F * ao + core_tint * att * (pow(max(0.0, dot(refl, toCore)), 18.0) * 1.6 + max(0.0, dot(n, toCore)) * 0.16) * F;
    out_col = vec4(col + haze * 0.58, 1.0);
}
"""
)

BLUR_FS = r"""#version 430
in vec2 uv;
out vec4 out_col;
uniform sampler2D A;
uniform vec2 dir;
uniform float th;
void main() {
    vec3 acc = vec3(0.0);
    float wsum = 0.0;
    for (int i = -8; i <= 8; ++i) {
        float w = exp(-float(i * i) / 22.0);
        vec3 s = texture(A, uv + dir * float(i)).rgb;
        if (th > 0.0) {
            float m = max(s.r, max(s.g, s.b));
            s *= smoothstep(th, th * 1.7, m);
            s = min(s, vec3(6.0));
        }
        acc += s * w;
        wsum += w;
    }
    out_col = vec4(acc / wsum, 1.0);
}
"""

POST_FS = (
    r"""#version 430
in vec2 uv;
out vec4 out_col;
uniform sampler2D A, B1, B2, B3;
uniform sampler3D LUT;
uniform float seed, ca, bl, vig, grain, ev, paper, paper_scale;
uniform float lut_mix, lut_size;
uniform vec3 lut_min, lut_max;
uniform vec2 cac;
"""
    + _NOISE_GLSL
    + r"""
vec3 shoulder(vec3 c) {
    vec3 excess = max(c - 0.78, 0.0);
    return min(c, 0.78) + 0.22 * (1.0 - exp(-excess / 0.30));
}
void main() {
    vec2 d = (uv - cac) * ca;
    vec3 c = vec3(texture(A, uv + d).r, texture(A, uv).g, texture(A, uv - d).b);
    vec3 bloom = texture(B1, uv).rgb * 0.42 + texture(B2, uv).rgb * 0.34 + texture(B3, uv).rgb * 0.24;
    c += bloom * bl;
    c *= ev;
    float r = length((uv - 0.5) * vec2(1.0, 0.72));
    c *= 1.0 - vig * smoothstep(0.32, 0.72, r);
    c = shoulder(c);
    vec3 s = mix(12.92 * c, 1.055 * pow(max(c, vec3(1e-5)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
    if (lut_mix > 0.001 && lut_size > 1.5) {
        vec3 norm = clamp((s - lut_min) / max(lut_max - lut_min, vec3(1e-5)), 0.0, 1.0);
        vec3 coord = (norm * (lut_size - 1.0) + 0.5) / lut_size;
        vec3 graded = texture(LUT, coord).rgb;
        s = mix(s, graded, clamp(lut_mix, 0.0, 1.0));
    }
    if (paper > 0.001) {
        vec2 ap = uv * vec2(1920.0, 1080.0) * max(paper_scale, 0.25);
        float loomV = kvsVNoise(ap * vec2(0.018, 0.24)) - 0.5;
        float loomH = kvsVNoise(ap * vec2(0.20, 0.022) + vec2(19.7, 3.1)) - 0.5;
        float tooth = kvsFbm(ap * 0.075 + vec2(4.2, 8.9)) - 0.5;
        float ripple = 0.22 * sin((ap.x * 0.18 + ap.y) * 1.15) + 0.14 * cos((ap.x - 0.28 * ap.y) * 1.42);
        float pulp = (kvsVNoise(ap * vec2(0.58, 0.13) + 31.7) * kvsVNoise(ap * vec2(0.14, 0.62) + 11.3) - 0.25) * 1.3;
        float sheet = loomV * 0.34 + loomH * 0.28 + tooth * 0.62 + ripple * 0.12 + pulp * 0.36;
        float pLum = dot(s, vec3(0.2126, 0.7152, 0.0722));
        // Modulate tonal extremes (light paper stock & deep shadows), keep midtone faces/crystals pristine
        float gate = mix(0.11, 0.94, smoothstep(0.58, 0.88, pLum)) + 0.34 * (1.0 - smoothstep(0.04, 0.24, pLum));
        s += vec3(sheet * 1.02, sheet * 0.99, sheet * 0.94) * paper * gate * 0.068;
    }
    vec2 g = gl_FragCoord.xy;
    float n1 = kvsHash(g + seed * 17.13) + kvsHash(g * 1.37 + seed * 5.1 + 40.0) - 1.0;
    float n2 = kvsVNoise(g * 0.62 + seed * 91.0) - 0.5;
    float lum = dot(s, vec3(0.2126, 0.7152, 0.0722));
    s += grain * (n1 * 0.58 + n2 * 0.90) * (0.35 + 0.65 * smoothstep(0.0, 0.35, lum) * smoothstep(1.15, 0.50, lum));
    s += (kvsHash(g + seed * 3.7) - 0.5) / 255.0;
    out_col = vec4(clamp(s, 0.0, 1.0), 1.0);
}
"""
)

COPY_FS = r"""#version 430
in vec2 uv;
out vec4 out_col;
uniform sampler2D A;
uniform float g;
void main() {
    out_col = texture(A, uv) * g;
}
"""
