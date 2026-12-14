import React, {useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {hash2} from '../core/random';
import {Ease} from '../core/easing';

const sample = (text: string, family: string, weight: number | string, cols: number) => {
  const font = (px: number) => `${weight} ${px}px ${family}`;
  const c = document.createElement('canvas');
  const fs = 160;
  const ctx = c.getContext('2d')!;
  ctx.font = font(fs);
  const w = Math.ceil(ctx.measureText(text).width) + 20;
  c.width = w;
  c.height = fs * 1.4;
  const g = c.getContext('2d')!;
  g.font = font(fs);
  g.textBaseline = 'middle';
  g.fillStyle = '#fff';
  g.fillText(text, 10, c.height / 2);
  const step = Math.max(2, Math.floor(w / cols));
  const data = g.getImageData(0, 0, c.width, c.height).data;
  const pts: [number, number][] = [];
  for (let y = 0; y < c.height; y += step)
    for (let x = 0; x < c.width; x += step) if (data[(y * c.width + x) * 4 + 3] > 128) pts.push([(x - c.width / 2) / step, (c.height / 2 - y) / step]);
  return pts;
};

/**
 * A word, glyph or symbol built from voxels. `assemble` 0 -> 1 flies the cubes in from a seeded
 * cloud; past 1 they stay put. Use `explode` 0 -> 1 to blow the shape apart again (transition out).
 * Any text in any installed font works: CJK, formulas, logograms, notation.
 */
export const SymbolVoxelCloud: React.FC<{
  text: string;
  /** Font family only (e.g. "'Noto Serif SC', serif"); weight goes in `weight`. */
  font?: string;
  weight?: number | string;
  cols?: number; // resolution across the text
  size?: number; // world width of the text
  depth?: number; // voxel layers in z
  assemble?: number;
  explode?: number;
  spread?: number;
  colors: string[];
  seed?: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
}> = ({text, font = "'Noto Sans SC', 'Anton', sans-serif", weight = 900, cols = 90, size = 9, depth = 2, assemble = 1, explode = 0, spread = 14, colors, seed = 1, position = [0, 0, 0], rotation = [0, 0, 0]}) => {
  const pts = useMemo(() => sample(text, font, weight, cols), [text, font, weight, cols]);
  const n = pts.length * depth;
  const ref = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const cs = useMemo(() => colors.map((c) => new THREE.Color(c)), [colors]);
  const cell = size / cols;
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    let i = 0;
    for (let k = 0; k < depth; k++)
      for (let q = 0; q < pts.length; q++, i++) {
        const [x, y] = pts[q];
        const h1 = hash2(i, seed);
        const h2 = hash2(i, seed + 1);
        const h3 = hash2(i, seed + 2);
        const delay = h1 * 0.55;
        const a = Ease.expoOut(Math.max(0, Math.min(1, (assemble - delay) / 0.45)));
        const e = Ease.expoIn(Math.max(0, Math.min(1, (explode - h2 * 0.4) / 0.6)));
        const sx = (h1 - 0.5) * spread * 2;
        const sy = (h2 - 0.5) * spread * 1.2;
        const sz = (h3 - 0.5) * spread * 2 + 4;
        const tx = x * cell;
        const ty = y * cell;
        const tz = (k - (depth - 1) / 2) * cell;
        const out = 1 + e * 6;
        dummy.position.set((sx + (tx - sx) * a) * out, (sy + (ty - sy) * a) * out, sz + (tz - sz) * a + e * (h3 - 0.3) * 18);
        dummy.rotation.set((1 - a) * h1 * 9 + e * h2 * 7, (1 - a) * h2 * 9 + e * h3 * 7, 0);
        const s = cell * 0.86 * (0.25 + 0.75 * a) * (1 - e * 0.6);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
        m.setColorAt(i, cs[h3 > 0.93 ? cs.length - 1 : Math.floor(h2 * Math.max(1, cs.length - 1))]);
      }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return (
    <group position={position} rotation={rotation}>
      <instancedMesh key={n} ref={ref} args={[undefined, undefined, n]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshLambertMaterial />
      </instancedMesh>
    </group>
  );
};
