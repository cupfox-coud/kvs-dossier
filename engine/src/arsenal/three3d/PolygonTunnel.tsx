import React from 'react';
import * as THREE from 'three';
import {mix} from '../core/theme';

/**
 * Endless polygon tunnel. `travel` is distance flown (frame-driven, eased by the caller);
 * rings wrap so the tunnel never ends. Sides 3..12 change the character completely:
 * 3 = prism, 4 = corridor, 6 = honeycomb, 8+ = barrel.
 */
export const PolygonTunnel: React.FC<{
  sides?: number;
  rings?: number;
  spacing?: number;
  radius?: number;
  thickness?: number; // ring band width as a share of the radius
  travel?: number;
  twist?: number; // radians of rotation per ring
  roll?: number;
  colors: string[];
  fade?: string; // far rings blend into this colour (use palette.base or ink)
  mirror?: boolean; // adds inner counter-rotating rings (mirror-hall feel)
  clear?: number; // length at the near end kept free: rings thin out before it, so no beam crosses a word standing in the tunnel
  position?: [number, number, number];
}> = ({sides = 6, rings = 26, spacing = 1.6, radius = 2.4, thickness = 0.16, travel = 0, twist = 0.12, roll = 0, colors, fade = '#000000', mirror = true, clear = 0, position = [0, 0, 0]}) => {
  const len = rings * spacing;
  return (
    <group position={position} rotation={[0, 0, roll]}>
      {Array.from({length: rings}).map((_, i) => {
        const z0 = (((i * spacing + travel) % len) + len) % len; // 0 = far end ... len = at camera
        const z = -len + z0;
        const k = z0 / len; // 0 far, 1 near
        const free = clear > 0 ? Math.max(0, Math.min(1, (len - clear - z0) / spacing)) : 1;
        if (free <= 0) return null;
        const idx = Math.round((i * spacing + travel - z0) / len) * rings + i; // stable identity for colour
        const col = mix(fade, colors[((i % colors.length) + colors.length) % colors.length], Math.pow(k, 0.7));
        return (
          <group key={i} position={[0, 0, z]} rotation={[0, 0, i * twist + idx * 0]}>
            <mesh>
              <ringGeometry args={[radius * (1 - thickness * free), radius, sides, 1]} />
              <meshBasicMaterial color={col} side={THREE.DoubleSide} toneMapped={false} />
            </mesh>
            {mirror && i % 2 === 0 ? (
              <mesh rotation={[0, 0, Math.PI / sides]} position={[0, 0, -spacing * 0.5]}>
                <ringGeometry args={[radius * 1.18, radius * (1.18 + 0.04 * free), sides, 1]} />
                <meshBasicMaterial color={mix(fade, colors[(i + 1) % colors.length], Math.pow(k, 0.7) * 0.8)} side={THREE.DoubleSide} toneMapped={false} />
              </mesh>
            ) : null}
          </group>
        );
      })}
    </group>
  );
};
