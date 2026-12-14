import React, {useMemo} from 'react';
import * as THREE from 'three';
import {hash2, rng} from '../core/random';
import {Ease} from '../core/easing';

type Pt = [number, number];
// Clip polygon by the half-plane closer to a than to b.
const clip = (poly: Pt[], a: Pt, b: Pt): Pt[] => {
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  const nx = b[0] - a[0];
  const ny = b[1] - a[1];
  const side = (p: Pt) => (p[0] - mx) * nx + (p[1] - my) * ny;
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const sp = side(p);
    const sq = side(q);
    if (sp <= 0) out.push(p);
    if (sp * sq < 0) {
      const t = sp / (sp - sq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
};

export const voronoiCells = (n: number, seed: number, aspect = 16 / 9) => {
  const r = rng(seed);
  const sites: Pt[] = Array.from({length: n}, () => [(r() - 0.5) * aspect, r() - 0.5]);
  return sites.map((s, i) => {
    let poly: Pt[] = [[-aspect / 2, -0.5], [aspect / 2, -0.5], [aspect / 2, 0.5], [-aspect / 2, 0.5]];
    for (let j = 0; j < n && poly.length; j++) if (j !== i) poly = clip(poly, s, sites[j]);
    return {site: s, poly};
  });
};

/**
 * Voronoi shattered mirror. The picture (texture) or flat palette colours break into shards that
 * fly toward / past the camera. `progress` 0 = intact, 1 = gone. Reverse it (1 -> 0) to assemble.
 * `impact` is the hit point in frame fractions: shards near it leave first.
 */
export const VoronoiShatter: React.FC<{
  progress: number;
  cells?: number;
  seed?: number;
  map?: THREE.Texture | null;
  colors?: string[];
  impact?: [number, number];
  height?: number; // world height of the pane
  aspect?: number;
  force?: number;
  gap?: number;
}> = ({progress, cells = 70, seed = 4, map = null, colors = ['#ffffff'], impact = [0.5, 0.5], height = 4.6, aspect = 16 / 9, force = 1, gap = 0.012}) => {
  const shards = useMemo(() => {
    return voronoiCells(cells, seed, aspect)
      .filter((c) => c.poly.length >= 3)
      .map((c, i) => {
        const g = new THREE.BufferGeometry();
        const pos: number[] = [];
        const uv: number[] = [];
        const [cx, cy] = c.poly.reduce((a, p) => [a[0] + p[0] / c.poly.length, a[1] + p[1] / c.poly.length], [0, 0] as Pt);
        const shrink = (p: Pt): Pt => [cx + (p[0] - cx) * (1 - gap * 4), cy + (p[1] - cy) * (1 - gap * 4)];
        for (let k = 1; k < c.poly.length - 1; k++)
          for (const p of [c.poly[0], c.poly[k], c.poly[k + 1]]) {
            const q = shrink(p);
            pos.push((q[0] - cx) * height, (q[1] - cy) * height, 0);
            uv.push(p[0] / aspect + 0.5, p[1] + 0.5);
          }
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.computeVertexNormals();
        return {g, cx, cy, i};
      });
  }, [cells, seed, aspect, height, gap]);
  const ix = (impact[0] - 0.5) * aspect;
  const iy = 0.5 - impact[1];
  return (
    <group>
      {shards.map((s) => {
        const dx = s.cx - ix;
        const dy = s.cy - iy;
        const dist = Math.hypot(dx, dy);
        const delay = Math.min(0.55, dist * 0.45);
        const t = Math.max(0, Math.min(1, (progress - delay) / (1 - delay)));
        const e = Ease.expoIn(t) * 0.7 + Ease.quartOut(t) * 0.3;
        const h = hash2(s.i, seed);
        const h2 = hash2(s.i, seed + 9);
        const nx = dx / (dist + 0.001);
        const ny = dy / (dist + 0.001);
        return (
          <mesh
            key={s.i}
            geometry={s.g}
            position={[(s.cx + nx * e * 2.2 * force * (0.5 + h)) * height, (s.cy + ny * e * 1.6 * force * (0.5 + h2)) * height, e * (2 + h * 9) * force]}
            rotation={[e * (h - 0.5) * 7, e * (h2 - 0.5) * 7, e * (h - h2) * 3]}
          >
            <meshBasicMaterial map={map ?? undefined} color={map ? '#ffffff' : colors[s.i % colors.length]} side={THREE.DoubleSide} transparent={!!map} />
          </mesh>
        );
      })}
    </group>
  );
};
