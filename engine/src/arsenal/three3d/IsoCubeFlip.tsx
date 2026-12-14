import React, {useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {Ease} from '../core/easing';
import {hash2} from '../core/random';

/**
 * Isometric cube page-flip. A wall of cubes seen in true isometric (use Stage3D camera.ortho);
 * a wave travels across and every cube turns a quarter or half, showing other face colours,
 * so the whole pattern re-tiles. progress 0 -> 1 = one full wipe.
 * faces: [top, left, right] colours before the flip; the flip rotates them into each other.
 */
export const IsoCubeFlip: React.FC<{
  progress: number;
  cols?: number;
  rows?: number;
  size?: number;
  faces: [string, string, string];
  direction?: [number, number]; // wave direction in grid space
  turns?: number; // quarter turns per cube
  seed?: number;
  wave?: number; // width of the wave front 0..1
}> = ({progress, cols = 16, rows = 12, size = 1, faces, direction = [1, 0.4], turns = 2, seed = 2, wave = 0.35}) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const mats = useMemo(() => {
    const [t, l, r] = faces.map((c) => new THREE.MeshBasicMaterial({color: c}));
    // box face order: +x, -x, +y, -y, +z, -z
    return [r, l, t, r, l, t];
  }, [faces]);
  const n = cols * rows;
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const dl = Math.hypot(direction[0], direction[1]);
    let i = 0;
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++, i++) {
        const u = ((x / cols) * direction[0] + (y / rows) * direction[1]) / dl;
        const d = u * (1 - wave) + hash2(i, seed) * 0.06;
        const t = Ease.expoInOut(Math.max(0, Math.min(1, (progress - d) / wave)));
        // staircase: the wall lies in the plane x+y+z=0, square-on to the isometric camera, so every
        // cube shows its top and two sides (rhombille tiling)
        const gx = x - cols / 2 + 0.5;
        const gz = y - rows / 2 + 0.5;
        dummy.position.set(gx * size, (-(gx + gz) + Math.sin(t * Math.PI) * 0.9) * size, gz * size);
        dummy.rotation.set(t * turns * (Math.PI / 2), 0, (x + y) % 2 ? t * turns * (Math.PI / 2) : 0);
        const s = size;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
      }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    // isometric: rotate the grid, keep the camera straight on
    <group rotation={[Math.atan(1 / Math.sqrt(2)), Math.PI / 4, 0]}>
      <instancedMesh key={n} ref={ref} args={[undefined, undefined, n]} material={mats} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
    </group>
  );
};
