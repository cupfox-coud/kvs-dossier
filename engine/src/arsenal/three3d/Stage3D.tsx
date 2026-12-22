import React, {useEffect, useRef} from 'react';
import {useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useFrame, useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {ThemeProvider, useTheme} from '../core/theme';
import {BeatBridge, useBeatContext} from '../core/beats';

export type Cam3D = {
  position?: [number, number, number];
  lookAt?: [number, number, number];
  fov?: number;
  roll?: number; // radians
  /** Orthographic half-height in world units; set to switch to an orthographic camera (isometric shots). */
  ortho?: number;
};

export const Rig: React.FC<{cam: Cam3D}> = ({cam}) => {
  const ref = useRef(cam);
  ref.current = cam;
  const {camera, size} = useThree();
  useFrame(() => {
    const c = ref.current;
    camera.position.set(...(c.position ?? [0, 0, 8]));
    camera.up.set(0, 1, 0);
    camera.lookAt(...(c.lookAt ?? [0, 0, 0]));
    if (c.roll) camera.rotateZ(c.roll);
    if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
      (camera as THREE.PerspectiveCamera).fov = c.fov ?? 40;
    } else if (c.ortho) {
      const o = camera as THREE.OrthographicCamera;
      const a = size.width / size.height;
      o.top = c.ortho;
      o.bottom = -c.ortho;
      o.left = -c.ortho * a;
      o.right = c.ortho * a;
    }
    camera.updateProjectionMatrix();
  }, -10);
  return null;
};

// Re-draw whenever React commits new props/state into the canvas (e.g. a texture that finished
// loading after the frame's own draw). Remotion only draws on frame change otherwise.
export const Redraw: React.FC = () => {
  const advance = useThree((s) => s.advance);
  useEffect(() => {
    advance(performance.now());
  });
  return null;
};

/**
 * 3D stage. The camera is a plain prop computed from useCurrentFrame() by the caller, so every
 * frame renders the same on every machine. Theme and beat contexts are bridged into the canvas.
 * Look rule: 3D obeys the 2D design. Flat or two-step shading, palette colours only, no fog haze.
 */
export const Stage3D: React.FC<{
  children: React.ReactNode;
  camera?: Cam3D;
  background?: string | null;
  style?: React.CSSProperties;
  lights?: boolean;
  /** Real cast shadows (hard-edged). Needs a light with castShadow: VaneArray brings its own. */
  shadows?: boolean;
}> = ({children, camera = {}, background = null, style, lights = true, shadows = false}) => {
  const {width, height} = useVideoConfig();
  const theme = useTheme();
  const beat = useBeatContext();
  const ortho = !!camera.ortho;
  return (
    <ThreeCanvas
      key={ortho ? 'o' : 'p'}
      width={width}
      height={height}
      dpr={1}
      orthographic={ortho}
      shadows={shadows ? 'percentage' : false}
      camera={ortho ? {near: -200, far: 400, position: [0, 0, 20]} : {fov: camera.fov ?? 40, near: 0.1, far: 400, position: [0, 0, 8]}}
      gl={{alpha: true, antialias: true}}
      style={{position: 'absolute', inset: 0, ...style}}
    >
      <ThemeProvider theme={theme}>
        <BeatBridge value={beat}>
          {background ? <color attach="background" args={[background]} /> : null}
          {lights ? (
            <>
              <ambientLight intensity={1.5} />
              <directionalLight position={[4, 6, 8]} intensity={2.2} />
              <directionalLight position={[-6, -2, 3]} intensity={0.7} />
            </>
          ) : null}
          <Rig cam={camera} />
          {children}
          <Redraw />
        </BeatBridge>
      </ThemeProvider>
    </ThreeCanvas>
  );
};
