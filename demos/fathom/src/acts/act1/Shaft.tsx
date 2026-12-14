// ACT 1 · two parts that live inside the 3D stage of the pressure shaft, so they turn with the camera:
//   <ShaftMarks>  a depth mark painted on the nearest rings of the arsenal's PolygonTunnel (4 sides), standing in the lower left corner
//   <PingRing>    one sound ring running out in a plane (under the letters, across the dial)
// Pure functions of their props.
import React, {useEffect, useMemo} from 'react';
import * as THREE from 'three';
import {clamp01, mix} from '@arsenal';

const label = (text: string, font: string) => {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.font = `600 92px ${font}`;
  g.textBaseline = 'middle';
  g.fillStyle = '#fff';
  g.fillText(text, 6, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

/** Takes the same numbers as the tunnel it marks. A ring keeps its number until it has passed the camera. */
export const ShaftMarks: React.FC<{rings: number; spacing: number; radius: number; travel: number; twist: number; roll: number; clear: number; color: string; fade: string; font: string; show?: number; metres?: number; max?: number}> = ({rings, spacing, radius, travel, twist, roll, clear, color, fade, font, show = 5, metres = 50, max = 40}) => {
  const maps = useMemo(() => Array.from({length: max}, (_, n) => label(String(n * metres).padStart(4, '0'), font)), [max, metres, font]);
  useEffect(() => () => maps.forEach((m) => m.dispose()), [maps]);
  const len = rings * spacing;
  const h = radius * Math.SQRT1_2;
  return (
    <group rotation={[0, 0, roll]}>
      {Array.from({length: rings}).map((_, i) => {
        const s = i * spacing + travel;
        const wraps = Math.floor(s / len);
        const z0 = s - wraps * len;
        const n = rings * (1 + wraps) - i;
        const free = clear > 0 ? clamp01((len - clear - z0) / spacing) : 1;
        const near = (len - clear - z0) / spacing; // 0 = the ring closest to the word
        const dim = clamp01((show - near) / 1.6); // only the first few rings are marked; farther ones would pile up
        if (n >= max || free <= 0.02 || dim <= 0.02) return null;
        const k = z0 / len;
        return (
          <group key={i} position={[0, 0, -len + z0]} rotation={[0, 0, i * twist - Math.PI / 4]}>
            <mesh position={[-h + 0.86, -h + 0.42, 0.01]}>
              <planeGeometry args={[1.2, 0.3]} />
              <meshBasicMaterial map={maps[n]} color={mix(fade, color, Math.pow(k, 0.4) * free * dim)} transparent depthWrite={false} toneMapped={false} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

export const PingRing: React.FC<{r: number; w: number; z?: number; color: string; o?: number}> = ({r, w, z = 0, color, o = 1}) =>
  o <= 0.01 || r <= w ? null : (
    <mesh position={[0, 0, z]}>
      <ringGeometry args={[r - w, r, 192]} />
      <meshBasicMaterial color={color} side={THREE.DoubleSide} transparent opacity={o} depthWrite={false} toneMapped={false} />
    </mesh>
  );
